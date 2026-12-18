<?php

namespace App\Console\Commands;

use App\Models\UserDirectory;
use App\Services\ProfileDirectoryService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Sinkronkan direktori identitas dari CSV (hasil ekspor aplikasi Survei FSM), lalu
 * lengkapi profil user yang sudah ada.
 *
 * Format CSV (baris pertama header): email,nim_nip,name,user_type,unit_code
 * Sinkron penuh per sumber: baris sumber yang tidak ada lagi di CSV akan dihapus
 * dari direktori (profil user yang sudah terisi tidak diubah).
 */
class ImportUserDirectory extends Command
{
    protected $signature = 'directory:import
        {file : Path CSV berheader email,nim_nip,name,user_type,unit_code}
        {--source=survey : Label sumber data}
        {--dry-run : Hanya hitung, tanpa menulis apa pun}';

    protected $description = 'Impor direktori email→NIM/NIP dan lengkapi profil user SSO';

    private const COLUMNS = ['email', 'nim_nip', 'name', 'user_type', 'unit_code'];

    public function handle(ProfileDirectoryService $directory): int
    {
        $path = $this->argument('file');
        $source = (string) $this->option('source');

        if (!is_readable($path)) {
            $this->error("File '{$path}' tidak dapat dibaca.");

            return self::FAILURE;
        }

        $handle = fopen($path, 'r');
        $header = array_map(fn ($h) => strtolower(trim((string) $h)), fgetcsv($handle) ?: []);
        $missing = array_diff(['email', 'nim_nip'], $header);
        if ($missing) {
            fclose($handle);
            $this->error('Kolom wajib tidak ada: ' . implode(', ', $missing));

            return self::FAILURE;
        }

        $rows = [];
        $skipped = 0;
        while (($line = fgetcsv($handle)) !== false) {
            $record = [];
            foreach (self::COLUMNS as $column) {
                $index = array_search($column, $header, true);
                $value = $index === false ? null : trim((string) ($line[$index] ?? ''));
                $record[$column] = $value === '' ? null : $value;
            }

            $email = mb_strtolower((string) $record['email']);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL) || blank($record['nim_nip']) || mb_strlen($record['nim_nip']) > 50) {
                $skipped++;
                continue;
            }

            $rows[$email] = ['email' => $email, 'source' => $source] + $record;
        }
        fclose($handle);

        $this->info(count($rows) . ' baris valid, ' . $skipped . ' dilewati.');

        if ($this->option('dry-run')) {
            return self::SUCCESS;
        }

        $removed = 0;
        DB::transaction(function () use ($rows, $source, &$removed) {
            $now = now();
            $payload = array_map(fn ($row) => $row + ['created_at' => $now, 'updated_at' => $now], array_values($rows));

            foreach (array_chunk($payload, 500) as $chunk) {
                UserDirectory::upsert($chunk, ['email'], ['nim_nip', 'name', 'user_type', 'unit_code', 'source', 'updated_at']);
            }

            $removed = UserDirectory::where('source', $source)
                ->whereNotIn('email', array_keys($rows))
                ->delete();
        });

        $completed = $directory->backfill();

        $this->info("Direktori '{$source}': " . count($rows) . " disimpan, {$removed} dihapus. Profil dilengkapi: {$completed}.");

        return self::SUCCESS;
    }
}

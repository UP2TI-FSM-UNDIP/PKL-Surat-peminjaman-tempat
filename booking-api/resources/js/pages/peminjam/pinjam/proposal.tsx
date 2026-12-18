import { formatDateShort } from '@/lib/date';
import { useEffect, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { useForm, useWatch } from 'react-hook-form';
import RoleLayout from '@/layouts/RoleLayout';
import { appPath, fetchJson } from '@/lib/http';
import { documentKey, type Document } from '@/types/document';
import { Button } from '@/components/ui/button/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Callout } from '@/components/ui/callout';
import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { buildProposalFormData } from '@/lib/proposalForm';
import { missingLabels } from '@/lib/completeness';
import { EquipmentEditor } from '@/features/bookings/EquipmentEditor';
import { ReservationSummaryCard } from '@/features/bookings/ReservationSummaryCard';
import type { AvailabilityBatch, AvailabilityBatchSlot, ReservationContent, ReservationSummary } from '@/types/reservation';
import type { ProposalFormValues } from '@/features/bookings/proposalForm.types';

interface Props {
  document: Document<ReservationContent>;
  summary: ReservationSummary;
}

function formatFileSize(bytes?: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${bytes} B`;
}

export default function ProposalPage({ document, summary }: Props) {
  const documentId = documentKey(document);
  const [file, setFile] = useState<File | null>(null);
  const [dirty, setDirty] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [open, setOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [slotConflicts, setSlotConflicts] = useState<AvailabilityBatchSlot[]>([]);
  const editable = document.status === 'DRAFT' || document.status === 'REVISION';
  const content = (document.content ?? {}) as ReservationContent;
  const savedProposalName = content.proposal_filename ?? null;
  const savedProposalSize = formatFileSize(content.proposal_size);

  const { register, control, handleSubmit, formState: { errors } } = useForm<ProposalFormValues>({
    defaultValues: {
      // Nama kegiatan sudah diisi saat reservasi; tinggal diperjelas bila perlu.
      event_name: content.event_name || content.purpose || '',
      event_form: content.event_form ?? '',
      objectives: content.objectives ?? '',
      benefits: content.benefits ?? '',
      target_audience: content.target_audience ?? '',
      equipment_items: content.equipment_items ?? [],
    },
  });
  const equipment = useWatch({ control, name: 'equipment_items' }) ?? [];

  useEffect(() => {
    const warning = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', warning);
    return () => window.removeEventListener('beforeunload', warning);
  }, [dirty]);

  /** Simpan proposal; `afterSave` menerima ringkasan terbaru dari server. */
  const save = (values: ProposalFormValues, afterSave?: (fresh: ReservationSummary) => void) => {
    const form = buildProposalFormData({
      content: { ...values, equipment_items: values.equipment_items.filter((item) => item.nama.trim() && item.jumlah > 0) },
      proposal: file,
    });
    router.post(appPath(`/peminjam/pinjam/${documentId}/proposal`), form, {
      forceFormData: true,
      preserveScroll: true,
      onStart: () => setProcessing(true),
      onFinish: () => setProcessing(false),
      onSuccess: (page) => {
        setDirty(false);
        setFile(null);
        afterSave?.((page.props as unknown as Props).summary);
      },
    });
  };

  /** Ajukan dibuka setelah proposal tersimpan dan dinyatakan lengkap oleh server. */
  const openSubmit = (fresh: ReservationSummary) => {
    if (!fresh.completeness.is_complete) {
      toast.error('Proposal belum lengkap.');
      return;
    }
    setSubmitError(null);
    setSlotConflicts([]);
    setOpen(true);
  };

  const submit = () =>
    router.post(appPath(`/peminjam/pinjam/${documentId}/submit`), {}, {
      onStart: () => setProcessing(true),
      onFinish: () => setProcessing(false),
      onError: async (errors) => {
        setOpen(false);
        if ('missing' in errors) {
          setSubmitError('Masih ada field proposal yang kurang. Perbaiki di step proposal.');
          return;
        }
        if ('proposal' in errors) {
          setSubmitError('Proposal belum lengkap.');
          return;
        }
        if ('reservation_deadline' in errors) {
          setSubmitError('Reservasi sudah kedaluwarsa. Buat reservasi baru.');
          return;
        }
        if ('slots' in errors) {
          const batch = await fetchJson<{ data: AvailabilityBatch }>('/rooms/check-availability-batch', {
            method: 'POST',
            body: { slots: content.slots ?? [], exclude_document_id: document.id },
          }).catch(() => null);
          setSlotConflicts(batch?.data.slots.filter((slot) => !slot.available) ?? []);
          setSubmitError('Slot bentrok. Batalkan reservasi lalu buat baru.');
          return;
        }
        if ('status' in errors) {
          setSubmitError('Dokumen tidak dapat diproses. Muat ulang halaman.');
          return;
        }
        setSubmitError(Object.values(errors)[0] ?? 'Gagal mengajukan peminjaman.');
      },
    });

  return (
    <RoleLayout>
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-semibold tracking-tight text-foreground text-[1.75rem]">Proposal Kegiatan</h1>
          <p className="text-sm text-muted-foreground">Jadwal reservasi sudah terkunci. Lengkapi proposal di bawah.</p>
        </div>
        <Link href={appPath(`/peminjam/pinjam/${documentId}`)} className="text-sm underline">Lihat detail</Link>
      </div>

      {!editable ? (
        <>
          <Card>
            <CardContent className="space-y-2 p-4 text-sm text-muted-foreground">
              <p>Proposal tidak dapat diubah pada status {document.status}.</p>
              {summary.reservation_deadline && <p>Batas proposal: {formatDateShort(summary.reservation_deadline)}</p>}
              {['REJECTED', 'EXPIRED', 'CANCELLED'].includes(document.status) && (
                <Link href={appPath('/peminjam/pinjam/baru')}><Button>Buat reservasi baru</Button></Link>
              )}
            </CardContent>
          </Card>
          <ReservationSummaryCard document={document} summary={summary} />
        </>
      ) : (
        <form className="space-y-5" onSubmit={handleSubmit((values) => save(values))} onChange={() => setDirty(true)}>
          <section className={sectionClass}>
            <SectionTitle step={1} title="Detail kegiatan" description="Sesuai proposal kegiatan." />
            <div className="grid gap-x-4 gap-y-5 md:grid-cols-2">
              <ProposalField id="event_name" label="Nama kegiatan" error={errors.event_name?.message} className="md:col-span-2">
                <Input id="event_name" placeholder="Contoh: Seminar Nasional Matematika 2026" {...register('event_name', { required: 'Wajib diisi' })} />
              </ProposalField>
              <ProposalField id="event_form" label="Bentuk kegiatan" hint="Mis. seminar, rapat, lomba, workshop">
                <Input id="event_form" placeholder="Contoh: Seminar" {...register('event_form')} />
              </ProposalField>
              <ProposalField id="target_audience" label="Sasaran peserta" className="md:col-span-2">
                <Input id="target_audience" placeholder="Contoh: Mahasiswa FSM angkatan 2024" {...register('target_audience')} />
              </ProposalField>
              <ProposalField id="objectives" label="Tujuan kegiatan" error={errors.objectives?.message}>
                <Textarea id="objectives" rows={3} placeholder="Apa yang ingin dicapai dari kegiatan ini" {...register('objectives', { required: 'Wajib diisi' })} />
              </ProposalField>
              <ProposalField id="benefits" label="Manfaat">
                <Textarea id="benefits" rows={3} placeholder="Manfaat bagi peserta" {...register('benefits')} />
              </ProposalField>
            </div>
          </section>

          <section className={sectionClass}>
            <SectionTitle step={2} title="Kebutuhan alat" description="Opsional." />
            <EquipmentEditor control={control} />
          </section>

          <section className={sectionClass}>
            <SectionTitle step={3} title="Proposal PDF" description="PDF, maks. 20 MB." />
            <label
              htmlFor="proposal"
              className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-black/15 bg-muted/50 p-4 transition-colors hover:bg-muted"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#ff3b30] text-[0.625rem] font-bold text-white">PDF</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.875rem] font-semibold">
                  {file ? file.name : document.file_proposal ? (savedProposalName || 'Proposal PDF tersimpan') : 'Pilih file proposal'}
                </span>
                <span className="block text-[0.8125rem] text-muted-foreground">
                  {file ? (
                    `${(file.size / 1024 / 1024).toFixed(2)} MB · akan diunggah saat disimpan`
                  ) : document.file_proposal && savedProposalName ? (
                    <>
                      {savedProposalSize ? `${savedProposalSize} · ` : ''}
                      <span className="font-medium text-green-700">Terunggah</span>
                    </>
                  ) : 'Klik untuk memilih file PDF'}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-white px-3 py-1 text-[0.8125rem] font-medium ring-1 ring-black/[0.08]">{file || document.file_proposal ? 'Ganti' : 'Pilih'}</span>
            </label>
            <input id="proposal" aria-label="Proposal PDF (maks. 20 MB)" type="file" accept="application/pdf" className="sr-only" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setDirty(true); }} />
            {!file && document.file_proposal && (
              <div className="flex justify-end">
                <a href={appPath(`/documents/${documentId}/file/proposal`)} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-primary underline underline-offset-2">Lihat</a>
              </div>
            )}
          </section>

          <ReservationSummaryCard document={document} summary={summary} />

          {submitError && <p className="text-sm text-destructive">{submitError}</p>}
          {slotConflicts.length > 0 && (
            <ul className="list-disc pl-5 text-sm text-destructive">
              {slotConflicts.map((slot) => <li key={slot.slot_index}>Slot #{slot.slot_index + 1} bentrok.</li>)}
            </ul>
          )}

          {!summary.completeness.is_complete && (
            <Callout tone="warning" title="Yang belum lengkap">
              <ul className="list-disc space-y-0.5 pl-4">
                {missingLabels(summary.completeness.missing_fields).map((label) => <li key={label}>{label}</li>)}
              </ul>
            </Callout>
          )}

          <section className={`${sectionClass} sm:flex sm:items-center sm:justify-between sm:gap-6 sm:space-y-0`}>
            <p className="text-[0.8125rem] text-muted-foreground">
              {equipment.length} alat · simpan draf kapan saja, lalu ajukan bila sudah lengkap.
            </p>
            <div className="flex shrink-0 gap-2">
              <Button type="submit" variant="outline" disabled={processing}>Simpan draf</Button>
              <Button
                type="button"
                disabled={processing}
                onClick={handleSubmit((values) => save(values, openSubmit))}
              >
                Ajukan Peminjaman
              </Button>
            </div>
          </section>
        </form>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan peminjaman?</DialogTitle>
            <DialogDescription>
              Slot akan dicek ulang terhadap bentrok. Setelah diajukan, jadwal tidak dapat diubah; pembatalan tersedia di halaman detail.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button type="button" onClick={submit} disabled={processing}>Ya, ajukan</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </RoleLayout>
  );
}

const sectionClass = 'space-y-5 rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] sm:p-6';

function SectionTitle({ step, title, description }: { step: number; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-[0.8125rem] font-semibold text-white">{step}</span>
      <div>
        <h2 className="font-semibold tracking-tight text-[1.0625rem]">{title}</h2>
        <p className="text-muted-foreground text-[0.8125rem]">{description}</p>
      </div>
    </div>
  );
}

function ProposalField({ id, label, hint, error, className, children }: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`space-y-2 ${className ?? ''}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

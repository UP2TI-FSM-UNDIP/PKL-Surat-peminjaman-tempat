import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { router } from '@inertiajs/react';
import { toast } from 'sonner';
import RoleLayout from '@/layouts/RoleLayout';
import { Button } from '@/components/ui/button/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { appPath } from '@/lib/http';
import { invalidateBookingRules } from '@/hooks/useBookingRules';
import { validatePolicyDraft } from '@/lib/policyRules';
import { PolicyTierEditor } from '@/features/admin-policy/PolicyTierEditor';
import { PolicySimulator } from '@/features/admin-policy/PolicySimulator';
import { PolicyAuditTable } from '@/features/admin-policy/PolicyAuditTable';
import type { BookingPolicy, PolicyAudit, PolicyDraft } from '@/types/booking-policy';

type Recalc = { count: number; affected: Array<{ document_id: number; deadline: string }> } | null;

interface Props {
  policy: BookingPolicy;
  audits: PolicyAudit[];
  /** Hasil hitung ulang dry run (flash session). */
  recalc: Recalc;
}

const firstError = (errors: Record<string, string>, fallback: string) => Object.values(errors)[0] ?? fallback;

export default function BookingPolicyPage({ policy, audits, recalc: recalcProp }: Props) {
  const { register, control, reset, handleSubmit, formState: { isDirty } } = useForm<PolicyDraft>({
    defaultValues: {
      name: 'Kebijakan Peminjaman', min_booking_days: 1, max_dates_per_room: 10,
      max_rooms_per_date: 5, max_total_room_hours: null, tiers: [],
    },
  });
  const draft = useWatch({ control }) as PolicyDraft;
  const [recalc, setRecalc] = useState<Recalc>(recalcProp);
  const [saving, setSaving] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const hydratedPolicyId = useRef<number | null>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- recalc juga di-reset lokal saat form berubah, jadi tidak bisa diturunkan dari prop
  useEffect(() => setRecalc(recalcProp), [recalcProp]);

  // Simpan membuat versi kebijakan baru (id baru) → form diisi ulang dari prop.
  useEffect(() => {
    if (hydratedPolicyId.current === policy.id) return;
    hydratedPolicyId.current = policy.id;
    reset({
      name: policy.name,
      min_booking_days: policy.min_booking_days,
      max_dates_per_room: policy.max_dates_per_room,
      max_rooms_per_date: policy.max_rooms_per_date,
      max_total_room_hours: policy.max_total_room_hours,
      tiers: policy.tiers.map((tier) => ({ min_days_before: tier.min_days_before, deadline_offset: tier.deadline_offset, label: tier.label })),
    });
  }, [policy, reset]);

  const errors = useMemo(() => validatePolicyDraft({ min_booking_days: draft.min_booking_days, tiers: draft.tiers ?? [] }), [draft.min_booking_days, draft.tiers]);

  const save = (values: PolicyDraft) =>
    router.put(appPath('/admin/kebijakan-peminjaman'), values as unknown as Record<string, never>, {
      preserveState: true,
      preserveScroll: true,
      onStart: () => setSaving(true),
      onFinish: () => setSaving(false),
      onSuccess: () => invalidateBookingRules(),
      onError: (errs) => toast.error(firstError(errs, 'Gagal menyimpan kebijakan.')),
    });

  const calculate = (dryRun: boolean) =>
    router.post(appPath('/admin/kebijakan-peminjaman/recalculate'), { dry_run: dryRun, policy_id: policy.id }, {
      preserveState: true,
      preserveScroll: true,
      onStart: () => setCalculating(true),
      onFinish: () => setCalculating(false),
      onError: (errs) => toast.error(firstError(errs, 'Gagal menghitung ulang.')),
    });

  const recalcDisabled = calculating || isDirty;
  const invalid = Object.keys(errors).length > 0;

  return (
    <RoleLayout>
      <form className="space-y-6" onSubmit={handleSubmit(save)} onChange={() => setRecalc(null)}>
        <h1 className="font-semibold tracking-tight text-foreground text-[1.75rem]">Kebijakan Peminjaman</h1>
        <Card>
          <CardHeader><CardTitle>Parameter</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div><Label htmlFor="name">Nama kebijakan</Label><Input id="name" {...register('name')} /></div>
            <div><Label htmlFor="min_booking_days">Minimal hari</Label><Input id="min_booking_days" type="number" min={1} {...register('min_booking_days', { valueAsNumber: true })} /></div>
            <div><Label htmlFor="max_dates_per_room">Maks. tanggal per ruang</Label><Input id="max_dates_per_room" type="number" min={1} {...register('max_dates_per_room', { valueAsNumber: true })} /></div>
            <div><Label htmlFor="max_rooms_per_date">Maks. ruang per tanggal</Label><Input id="max_rooms_per_date" type="number" min={1} {...register('max_rooms_per_date', { valueAsNumber: true })} /></div>
            <div><Label htmlFor="max_total_room_hours">Maks. total jam (opsional)</Label><Input id="max_total_room_hours" type="number" min={1} {...register('max_total_room_hours', { setValueAs: (value) => value === '' || value == null ? null : Number(value) })} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Tier deadline</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <PolicyTierEditor control={control} />
            {Object.values(errors).map((error) => <p key={error} className="text-sm text-destructive">{error}</p>)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Simulasi deadline</CardTitle>
            <p className="text-sm text-muted-foreground">
              Pilih tanggal pengajuan dan tanggal peminjaman untuk melihat tier dan deadline yang berlaku.
            </p>
          </CardHeader>
          <CardContent>
            <PolicySimulator draft={draft} />
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={invalid || saving}>Simpan</Button>
          <Button type="button" variant="outline" onClick={() => calculate(true)} disabled={recalcDisabled}>
            {isDirty ? 'Simpan dulu untuk hitung ulang' : 'Hitung ulang kebijakan'}
          </Button>
          {recalc && (
            <Button type="button" variant="destructive" onClick={() => calculate(false)} disabled={recalcDisabled}>
              Terapkan ke {recalc.count} dokumen
            </Button>
          )}
        </div>
        {recalc && (
          <div className="space-y-2 rounded-lg border p-3">
            <p className="text-sm text-muted-foreground">{recalc.count} dokumen DRAFT/REVISION akan diperbarui.</p>
            <ul className="max-h-48 space-y-1 overflow-auto text-sm">
              {recalc.affected.map((item) => (
                <li key={item.document_id}>Dokumen #{item.document_id} → deadline {item.deadline}</li>
              ))}
            </ul>
          </div>
        )}

        <Card>
          <CardHeader><CardTitle>Audit</CardTitle></CardHeader>
          <CardContent><PolicyAuditTable audits={audits} /></CardContent>
        </Card>
      </form>
    </RoleLayout>
  );
}

import { formatDateShort } from '@/lib/date';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createFileRoute, Link, useNavigate, useParams } from '@tanstack/react-router';
import { useForm, useWatch } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { DragEvent, ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { AxiosError } from 'axios';
import { documentService } from '@/services/document.service';
import { reservationService } from '@/services/reservation.service';
import { buildProposalFormData } from '@/lib/proposalForm';
import { getErrorMessage, getErrorStatus } from '@/lib/errors';
import { EquipmentEditor } from '@/features/bookings/EquipmentEditor';
import { ReservationSummaryCard } from '@/features/bookings/ReservationSummaryCard';
import type { AvailabilityBatchSlot, ReservationContent } from '@/types/reservation';
import { documentKey } from '@/types/document';
import type { ProposalFormValues } from '@/features/bookings/proposalForm.types';

export const Route = createFileRoute('/peminjam/pinjam/$documentId/proposal')({ component: ProposalPage });

const PROPOSAL_MAX_BYTES = 20 * 1024 * 1024;

function validateProposalFile(candidate: File): string | null {
  const isPdf =
    candidate.type === 'application/pdf' ||
    (!candidate.type && candidate.name.toLowerCase().endsWith('.pdf'));
  if (!isPdf) return 'Hanya file PDF yang diperbolehkan.';
  if (candidate.size > PROPOSAL_MAX_BYTES) return 'Ukuran file maksimal 20 MB.';
  return null;
}

function formatFileSize(bytes?: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${bytes} B`;
}

function ProposalPage() {
  const { documentId } = useParams({ from: '/peminjam/pinjam/$documentId/proposal' });
  const id = documentId;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [dirty, setDirty] = useState(false);
  const [open, setOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [slotConflicts, setSlotConflicts] = useState<AvailabilityBatchSlot[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const hydratedDocumentId = useRef<number | null>(null);

  const documentQuery = useQuery({ queryKey: ['document', id], queryFn: () => documentService.getDocument(id) });
  const summaryQuery = useQuery({ queryKey: ['reservation-summary', id], queryFn: () => reservationService.summary(id) });
  const document = documentQuery.data;
  const summary = summaryQuery.data;
  const editable = document?.status === 'DRAFT' || document?.status === 'REVISION';
  const savedProposalName = (document?.content as ReservationContent | undefined)?.proposal_filename ?? null;
  const savedProposalSize = formatFileSize((document?.content as ReservationContent | undefined)?.proposal_size);

  const handleProposalFile = (candidate: File | null) => {
    if (!candidate) return;
    const error = validateProposalFile(candidate);
    if (error) {
      setFileError(error);
      return;
    }
    setFileError(null);
    setFile(candidate);
    setDirty(true);
  };

  const handleDragOver = (event: DragEvent<HTMLLabelElement>) => {
    if (!editable) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setDragOver(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLLabelElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDragOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    if (!editable) return;
    event.preventDefault();
    setDragOver(false);
    const dropped = event.dataTransfer.files?.[0] ?? null;
    handleProposalFile(dropped);
  };

  const openProposal = async () => {
    if (!document) return;
    const tab = window.open('', '_blank');
    if (!tab) {
      toast.error('Popup diblokir. Izinkan popup untuk melihat proposal.');
      return;
    }
    tab.opener = null;
    try {
      const { objectUrl } = await documentService.fetchFileUrl(documentKey(document));
      tab.location.href = objectUrl;
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (error) {
      tab.close();
      toast.error(getErrorMessage(error, 'Proposal tidak dapat dibuka.'));
    }
  };

  const { register, control, handleSubmit, reset, getValues, clearErrors, formState: { errors } } = useForm<ProposalFormValues>({
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { event_name: '', event_nature: '', event_form: '', objectives: '', benefits: '', target_audience: '', equipment_items: [] },
  });
  const equipment = useWatch({ control, name: 'equipment_items' }) ?? [];

  useLayoutEffect(() => {
    if (!document || hydratedDocumentId.current === document.id) return;
    const content = document.content as ReservationContent | undefined;
    if (!content) return;
    hydratedDocumentId.current = document.id;
    reset({
      // Nama kegiatan sudah diisi saat reservasi; tinggal diperjelas bila perlu.
      event_name: content.event_name || content.purpose || '',
      event_nature: content.event_nature ?? '',
      event_form: content.event_form ?? '',
      objectives: content.objectives ?? '',
      benefits: content.benefits ?? '',
      target_audience: content.target_audience ?? '',
      equipment_items: content.equipment_items ?? [],
    });
  }, [document, reset]);

  useEffect(() => {
    const warning = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', warning);
    return () => window.removeEventListener('beforeunload', warning);
  }, [dirty]);

  const mutation = useMutation({
    mutationFn: (values: ProposalFormValues) => reservationService.updateProposal(id, buildProposalFormData({
      content: { ...values, equipment_items: values.equipment_items.filter((item) => item.nama.trim() && item.jumlah > 0) },
      proposal: file,
    })),
    onSuccess: async () => {
      setDirty(false);
      setFile(null);
      await queryClient.invalidateQueries({ queryKey: ['document', id] });
      await queryClient.invalidateQueries({ queryKey: ['reservation-summary', id] });
      toast.success('Proposal disimpan.');
    },
    onError: (error) => toast.error(getErrorMessage(error, 'Gagal menyimpan proposal.')),
  });

  const submit = useMutation({
    mutationFn: () => documentService.submitDocument(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      await queryClient.invalidateQueries({ queryKey: ['document', id] });
      await queryClient.invalidateQueries({ queryKey: ['reservation-summary', id] });
      await queryClient.invalidateQueries({ queryKey: ['room-bookings'] });
      toast.success('Peminjaman diajukan.');
      await navigate({ to: '/peminjam/pinjam/$documentId', params: { documentId } });
    },
    onError: async (error) => {
      setOpen(false);
      const status = getErrorStatus(error);
      const errors = (error as AxiosError<{ errors?: Record<string, unknown> }>).response?.data?.errors ?? {};
      if (status === 422 && 'missing' in errors) {
        setSubmitError('Masih ada field proposal yang kurang. Perbaiki di step proposal.');
        return;
      }
      if (status === 422 && 'proposal' in errors) {
        setSubmitError('Proposal belum lengkap.');
        return;
      }
      if (status === 422 && 'reservation_deadline' in errors) {
        setSubmitError('Reservasi sudah kedaluwarsa. Buat reservasi baru.');
        return;
      }
      if (status === 422 && 'slots' in errors) {
        const batch = await reservationService.checkAvailabilityBatch(
          (document?.content as ReservationContent | undefined)?.slots ?? [],
          document?.id,
        );
        setSlotConflicts(batch.slots.filter((slot) => !slot.available));
        setSubmitError('Slot bentrok. Batalkan reservasi lalu buat baru.');
        return;
      }
      if (status === 400) {
        setSubmitError('Dokumen tidak dapat diproses. Muat ulang halaman.');
        return;
      }
      if (status === 403) {
        setSubmitError('Anda tidak berhak mengajukan dokumen ini.');
        return;
      }
      setSubmitError(getErrorMessage(error, 'Gagal mengajukan peminjaman.'));
    },
  });

  const saveDraft = () => {
    clearErrors();
    mutation.mutate(getValues());
  };

  if (documentQuery.isLoading || summaryQuery.isLoading) return <p className="text-sm text-muted-foreground">Memuat…</p>;
  if (!document) return <p className="text-sm text-destructive">Dokumen tidak ditemukan.</p>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-semibold tracking-tight text-foreground text-[1.75rem]">Proposal Kegiatan</h1>
          <p className="text-sm text-muted-foreground">Jadwal reservasi sudah terkunci. Lengkapi proposal di bawah.</p>
        </div>
        <Link to="/peminjam/pinjam/$documentId" params={{ documentId }} className="text-sm underline">Lihat detail</Link>
      </div>

      {!editable ? (
        <>
          <Card>
            <CardContent className="space-y-2 p-4 text-sm text-muted-foreground">
              <p>Proposal tidak dapat diubah pada status {document.status}.</p>
              {summary?.reservation_deadline && <p>Batas proposal: {formatDateShort(summary.reservation_deadline)}</p>}
              {['REJECTED', 'EXPIRED', 'CANCELLED'].includes(document.status) && (
                <Link to="/peminjam/pinjam/baru"><Button>Buat reservasi baru</Button></Link>
              )}
            </CardContent>
          </Card>
          <ReservationSummaryCard document={document} summary={summary} />
        </>
      ) : (
        <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); saveDraft(); }} onChange={() => setDirty(true)}>
          <section className={sectionClass}>
            <SectionTitle step={1} title="Detail kegiatan" description="Sesuai proposal kegiatan." />
            <div className="grid gap-x-4 gap-y-5 md:grid-cols-2">
              <ProposalField id="event_name" label="Nama kegiatan" error={errors.event_name?.message} className="md:col-span-2">
                <Input id="event_name" placeholder="Contoh: Seminar Nasional Matematika 2026" {...register('event_name', { validate: (value) => value.trim().length > 0 || 'Wajib diisi' })} />
              </ProposalField>
              <ProposalField id="event_nature" label="Sifat kegiatan" hint="Mis. akademik, non-akademik, internal" error={errors.event_nature?.message}>
                <Input id="event_nature" placeholder="Contoh: Akademik" {...register('event_nature', { validate: (value) => value.trim().length > 0 || 'Wajib diisi' })} />
              </ProposalField>
              <ProposalField id="event_form" label="Bentuk kegiatan" hint="Mis. seminar, rapat, lomba, workshop" error={errors.event_form?.message}>
                <Input id="event_form" placeholder="Contoh: Seminar" {...register('event_form', { validate: (value) => value.trim().length > 0 || 'Wajib diisi' })} />
              </ProposalField>
              <ProposalField id="target_audience" label="Sasaran peserta" className="md:col-span-2" error={errors.target_audience?.message}>
                <Input id="target_audience" placeholder="Contoh: Mahasiswa FSM angkatan 2024" {...register('target_audience', { validate: (value) => value.trim().length > 0 || 'Wajib diisi' })} />
              </ProposalField>
              <ProposalField id="objectives" label="Tujuan kegiatan" error={errors.objectives?.message}>
                <Textarea id="objectives" rows={3} placeholder="Apa yang ingin dicapai dari kegiatan ini" {...register('objectives', { validate: (value) => value.trim().length > 0 || 'Wajib diisi' })} />
              </ProposalField>
              <ProposalField id="benefits" label="Manfaat" error={errors.benefits?.message}>
                <Textarea id="benefits" rows={3} placeholder="Manfaat bagi peserta" {...register('benefits', { validate: (value) => value.trim().length > 0 || 'Wajib diisi' })} />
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
              onDragOver={handleDragOver}
              onDragEnter={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed p-4 transition-colors ${dragOver ? 'border-primary bg-[color-mix(in_srgb,var(--primary)_8%,white)] ring-2 ring-primary/30' : 'border-black/15 bg-muted/50 hover:bg-muted'}`}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#ff3b30] text-[0.625rem] font-bold text-white">PDF</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.875rem] font-semibold">
                  {dragOver ? 'Lepaskan file di sini' : file ? file.name : document.file_proposal ? (savedProposalName || 'Proposal PDF tersimpan') : 'Pilih file proposal'}
                </span>
                <span className="block text-[0.8125rem] text-muted-foreground">
                  {dragOver ? (
                    'File PDF, maks. 20 MB'
                  ) : file ? (
                    `${(file.size / 1024 / 1024).toFixed(2)} MB · akan diunggah saat disimpan`
                  ) : document.file_proposal ? (
                    <>
                      {savedProposalSize ? `${savedProposalSize} · ` : ''}
                      <span className="font-medium text-[var(--status-approved-text)]">Terunggah</span>
                    </>
                  ) : 'Klik untuk memilih file PDF, atau seret file ke sini'}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-white px-3 py-1 text-[0.8125rem] font-medium ring-1 ring-black/[0.08]">{file || document.file_proposal ? 'Ganti' : 'Pilih'}</span>
            </label>
            <input id="proposal" aria-label="Proposal PDF (maks. 20 MB)" type="file" accept="application/pdf" className="sr-only" onChange={(event) => {
                event.stopPropagation();
                handleProposalFile(event.target.files?.[0] ?? null);
                event.target.value = '';
              }} />
            {fileError && <p className="text-xs text-destructive">{fileError}</p>}
            {!file && document.file_proposal && (
              <div className="flex justify-end">
                <button type="button" onClick={openProposal} className="text-xs font-medium text-primary underline underline-offset-2">Lihat</button>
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

          <section className={`${sectionClass} sm:flex sm:items-center sm:justify-between sm:gap-6 sm:space-y-0`}>
            <p className="text-[0.8125rem] text-muted-foreground">
              {equipment.length} alat · simpan draf kapan saja, lalu ajukan peminjaman.
            </p>
            <div className="flex shrink-0 gap-2">
              <Button type="submit" variant="outline" disabled={mutation.isPending}>Simpan draf</Button>
              <Button
                type="button"
                disabled={mutation.isPending || submit.isPending}
                onClick={() => {
                  if (!file && !document.file_proposal) {
                    setFileError('Proposal PDF wajib diunggah.');
                  } else if (fileError === 'Proposal PDF wajib diunggah.') {
                    setFileError(null);
                  }
                  void handleSubmit(async (values) => {
                    if (!file && !document.file_proposal) return;
                    try {
                      await mutation.mutateAsync(values);
                      const fresh = await reservationService.summary(id);
                      if (!fresh.completeness.is_complete) {
                        toast.error('Proposal belum lengkap.');
                        return;
                      }
                      setSubmitError(null);
                      setSlotConflicts([]);
                      setOpen(true);
                    } catch {
                      return;
                    }
                  })();
                }}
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
            <Button type="button" onClick={() => submit.mutate()} disabled={submit.isPending}>Ya, ajukan</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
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

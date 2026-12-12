export type RecordDialogRequest =
  | { kind: 'crop'; mode: 'create'; requestId: number }
  | { kind: 'crop'; mode: 'edit'; recordId: number; requestId: number }
  | { kind: 'harvest'; mode: 'create'; requestId: number }
  | { kind: 'harvest'; mode: 'edit'; recordId: number; requestId: number }

export function useRecordDialogs() {
  const request = useState<RecordDialogRequest | null>('agritrack-record-dialog', () => null)
  const nextRequestId = useState('agritrack-record-dialog-id', () => 0)

  function openCropCreate() {
    request.value = { kind: 'crop', mode: 'create', requestId: ++nextRequestId.value }
  }

  function openCropEdit(recordId: number) {
    request.value = { kind: 'crop', mode: 'edit', recordId, requestId: ++nextRequestId.value }
  }

  function openHarvestCreate() {
    request.value = { kind: 'harvest', mode: 'create', requestId: ++nextRequestId.value }
  }

  function openHarvestEdit(recordId: number) {
    request.value = { kind: 'harvest', mode: 'edit', recordId, requestId: ++nextRequestId.value }
  }

  function close() {
    request.value = null
  }

  return { request, openCropCreate, openCropEdit, openHarvestCreate, openHarvestEdit, close }
}

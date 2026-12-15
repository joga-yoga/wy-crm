import { create } from 'zustand'
import { useAuthStore } from '@/stores/auth-store'

// Volatile UI state only. Never put staff searches in URLs or browser storage.
const useTerms = create<Record<string, string>>(() => ({}))
useAuthStore.subscribe(({ auth }, previous) => {
  if (auth.accessToken !== previous.auth.accessToken)
    useTerms.setState({}, true)
})

function normalize(text: string) {
  return text.normalize('NFC').toLocaleLowerCase('pl')
}

export function useRecordSearch<T>(
  section: string,
  records: T[],
  fields: (record: T) => (string | null)[]
) {
  const value = useTerms((terms) => terms[section] ?? '')
  const term = normalize(value.trim())
  const matches = term
    ? records.filter((row) =>
        fields(row).some((field) => field && normalize(field).includes(term))
      )
    : records
  return {
    matches,
    searchProps: {
      value,
      onChange: (next: string) => useTerms.setState({ [section]: next }),
      count: matches.length,
      total: records.length,
    },
  }
}

import { checks, rate, score, stages, useMetrics } from '@/stores/offer-metrics'
import { useRows } from './memory'

export function Accuracy({ id }: { id: string }) {
  const rating = useMetrics((s) => s.samples.get(id))
  return (
    <details>
      <summary>Rate preparation accuracy</summary>
      <p>
        Compare the initial result with the source. Leave unknown fields
        unrated.
      </p>
      <div className='flex flex-wrap gap-3'>
        {checks.map((key) => (
          <label key={key} className='grid gap-1 capitalize'>
            {key}
            <select
              className='rounded border bg-background p-1'
              value={rating?.[key] ?? ''}
              onChange={(e) => rate(id, key, e.target.value)}
            >
              <option value=''>Unrated</option>
              <option value='correct'>Correct</option>
              <option value='corrected'>Needs correction</option>
            </select>
          </label>
        ))}
      </div>
    </details>
  )
}
export function SessionSummary() {
  const data = useMetrics()
  const branches = useRows(
    (rows) =>
      [...rows.values()].filter(
        (r) => r.search === 'done' || r.search === 'failed'
      ).length
  )
  return (
    <details className='text-sm'>
      <summary className='cursor-pointer'>
        This tab · search and preparation
      </summary>
      <div className='my-2 grid max-w-lg gap-2 rounded border p-3'>
        <p>
          {branches} branches searched · {data.found} links found (unique per
          search) · {data.checked} page checks · {data.unavailable} unavailable
          · {data.selected} selections
        </p>
        <table className='text-left'>
          <thead>
            <tr>
              <th>Provider step</th>
              <th>Attempts</th>
              <th>Measured time</th>
            </tr>
          </thead>
          <tbody>
            {(Object.keys(stages) as (keyof typeof stages)[]).map((key) => {
              const { calls, ms } = data.timing[key]
              return (
                <tr key={key}>
                  <td>{stages[key]}</td>
                  <td>{calls}</td>
                  <td>{calls ? ms.toFixed(1) + ' ms' : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p>
          Observed calls include failures. {data.missing} requests without
          measurements. Billed and estimated costs unknown for each step. No
          rates available.
        </p>
        <strong>Manual sample · corrections / rated</strong>
        <p>
          {checks
            .map((key) => key + ' ' + score(key, data.samples))
            .join(' · ')}
        </p>
      </div>
    </details>
  )
}

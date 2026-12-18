import type { Facts, Workshop } from '@/types/directory-offer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { withSessions, workshopPlan } from './model'

export function Field({
  label,
  value,
  set,
  type = 'text',
}: {
  label: string
  value?: string | number
  set: (v: string) => void
  type?: string
}) {
  const props = {
    value: value ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(e.target.value),
  }
  return (
    <label className='block'>
      {label}
      {type === 'long' ? (
        <Textarea {...props} />
      ) : (
        <Input
          type={type}
          step={type === 'number' ? 'any' : undefined}
          {...props}
        />
      )}
    </label>
  )
}
export function Choice({
  label,
  value,
  options,
  set,
}: {
  label: string
  value?: string
  options: string[]
  set: (v: string) => void
}) {
  return (
    <label>
      {label}
      <select
        className='block w-full rounded border bg-background p-2'
        value={value ?? ''}
        onChange={(e) => set(e.target.value)}
      >
        <option value=''>Choose…</option>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  )
}
function Rows<T>({
  title,
  items = [],
  empty,
  render,
  set,
}: {
  title: string
  items?: T[]
  empty: T
  render: (v: T, update: (value: Partial<T>) => void) => React.ReactNode
  set: (rows: T[]) => void
}) {
  return (
    <fieldset className='space-y-2 rounded border p-2'>
      <legend>{title}</legend>
      {items.map((v, i) => (
        <div key={i} className='space-y-2'>
          {render(v, (value) =>
            set(items.map((old, j) => (j === i ? { ...old, ...value } : old)))
          )}
          <Button
            size='sm'
            variant='ghost'
            onClick={() => set(items.filter((_, j) => j !== i))}
          >
            Remove {title}
          </Button>
        </div>
      ))}
      <Button variant='outline' onClick={() => set([...items, empty])}>
        Add {title}
      </Button>
    </fieldset>
  )
}
function WorkshopSessions({
  facts,
  change,
}: {
  facts: Workshop
  change: (value: Workshop) => void
}) {
  const { rows, extra, problem } = workshopPlan(facts)
  return (
    <>
      <Rows
        title='session'
        items={rows}
        empty={{ description: '' }}
        set={(next) => change(withSessions(facts, next, extra))}
        render={(row, update) => (
          <>
            <div className='grid gap-2 sm:grid-cols-2'>
              {(['start_time', 'end_time'] as const).map((key) => (
                <Field
                  key={key}
                  label={key === 'start_time' ? 'Session start' : 'Session end'}
                  type='datetime-local'
                  value={row[key]?.slice(0, 16)}
                  set={(v) => update({ [key]: v ? v + ':00Z' : undefined })}
                />
              ))}
            </div>
            <Field
              label='Program description'
              type='long'
              value={row.description}
              set={(description) => update({ description })}
            />
            {!row.description.trim() && (
              <p className='text-sm text-destructive'>
                Verify and enter the description for this session.
              </p>
            )}
          </>
        )}
      />
      {problem && <p className='text-sm text-destructive'>{problem}</p>}
      {extra.map((block, i) => {
        const remaining = extra.filter((_, j) => i !== j)
        return (
          <div key={i} className='space-y-2 rounded border p-2'>
            <strong>Extra program description {i + 1}</strong>
            <p className='whitespace-pre-wrap'>{block.description}</p>
            <Button
              variant='outline'
              onClick={() =>
                change(
                  withSessions(
                    facts,
                    [...rows, { description: block.description ?? '' }],
                    remaining
                  )
                )
              }
            >
              Add session for description
            </Button>
            <Button
              variant='ghost'
              onClick={() => change(withSessions(facts, rows, remaining))}
            >
              Remove extra description
            </Button>
          </div>
        )
      })}
    </>
  )
}

const number = (s: string) => (s === '' ? undefined : Number(s))
export function FactFields({
  value: f,
  change,
}: {
  value: Facts
  change: (value: Facts) => void
}) {
  const common = (
    v: Partial<
      Pick<
        Facts,
        | 'title'
        | 'description'
        | 'price'
        | 'deposit_amount'
        | 'currency'
        | 'payment_terms'
        | 'important_info'
        | 'cancellation_policy'
        | 'balance_payment_methods'
        | 'program'
      >
    >
  ) => change({ ...f, ...v })
  const list = (
    label: string,
    values: string[] | undefined,
    set: (x: string[]) => void
  ) => (
    <Field
      label={label + ' · one per line'}
      type='long'
      value={values?.join('\n')}
      set={(v) => set(v.split('\n'))}
    />
  )
  return (
    <>
      <Field label='Title' value={f.title} set={(title) => common({ title })} />
      <Field
        label='Description'
        value={f.description}
        type='long'
        set={(description) => common({ description })}
      />
      {f.kind !== 'course' && (
        <Choice
          label='Language'
          value={f.language}
          options={['pl', 'en']}
          set={(v) => change({ ...f, language: v || undefined })}
        />
      )}
      {f.kind !== 'retreat' && (
        <>
          <div className='flex gap-4'>
            <label>
              <input
                type='checkbox'
                checked={!!f.is_online}
                onChange={(e) => change({ ...f, is_online: e.target.checked })}
              />{' '}
              Online
            </label>
            <label>
              <input
                type='checkbox'
                checked={!!f.is_onsite}
                onChange={(e) => change({ ...f, is_onsite: e.target.checked })}
              />{' '}
              On site
            </label>
          </div>
          {list('Goals', f.goals, (goals) => change({ ...f, goals }))}
        </>
      )}
      {f.kind === 'workshop' ? (
        <WorkshopSessions facts={f} change={change} />
      ) : (
        <div className='grid gap-2 sm:grid-cols-2'>
          <Field
            label='Start date'
            type='date'
            value={f.start_date}
            set={(v) => change({ ...f, start_date: v || undefined })}
          />
          <Field
            label='End date'
            type='date'
            value={f.end_date}
            set={(v) => change({ ...f, end_date: v || undefined })}
          />
        </div>
      )}
      {f.kind !== 'workshop' && (!f.start_date || !f.end_date) && (
        <p className='text-sm text-muted-foreground'>
          Confirm both dates before preview.
        </p>
      )}
      {f.kind !== 'workshop' && (
        <Rows
          title='program block'
          items={f.program}
          empty={{}}
          set={(program) => common({ program })}
          render={(block, update) => (
            <>
              {f.kind === 'course' && (
                <>
                  <Field
                    label='Block date'
                    type='date'
                    value={block.start_date}
                    set={(v) => update({ start_date: v || undefined })}
                  />
                  <Field
                    label='Block end'
                    type='date'
                    value={block.end_date}
                    set={(v) => update({ end_date: v || undefined })}
                  />
                </>
              )}
              <Field
                label='Program description'
                type='long'
                value={block.description}
                set={(description) => update({ description })}
              />
            </>
          )}
        />
      )}
      {f.kind === 'retreat' && (
        <>
          {list('Main attractions', f.main_attractions, (main_attractions) =>
            change({ ...f, main_attractions })
          )}
          {list('Included', f.price_includes, (price_includes) =>
            change({ ...f, price_includes })
          )}
          {list('Excluded', f.price_excludes, (price_excludes) =>
            change({ ...f, price_excludes })
          )}
          {list('Extra activities', f.paid_attractions, (paid_attractions) =>
            change({ ...f, paid_attractions })
          )}
          {['beginner', 'intermediate', 'advanced'].map((level) => (
            <label key={level} className='mr-3'>
              <input
                type='checkbox'
                checked={!!f.skill_level?.includes(level)}
                onChange={(e) =>
                  change({
                    ...f,
                    skill_level: e.target.checked
                      ? [...(f.skill_level ?? []), level]
                      : f.skill_level?.filter((x) => x !== level),
                  })
                }
              />{' '}
              {level}
            </label>
          ))}
          <Field
            label='Accommodation'
            type='long'
            value={f.accommodation_description}
            set={(accommodation_description) =>
              change({ ...f, accommodation_description })
            }
          />
          <Field
            label='Food'
            type='long'
            value={f.food_description}
            set={(food_description) => change({ ...f, food_description })}
          />
          <Field
            label='Welcome'
            type='long'
            value={f.guest_welcome_description}
            set={(guest_welcome_description) =>
              change({ ...f, guest_welcome_description })
            }
          />
        </>
      )}
      {f.kind === 'course' && (
        <>
          <label>
            <input
              type='checkbox'
              checked={!!f.is_teacher_training}
              onChange={(e) =>
                change({ ...f, is_teacher_training: e.target.checked })
              }
            />{' '}
            Teacher training
          </label>
          <Field
            label='Training hours'
            type='number'
            value={f.training_hours}
            set={(v) => change({ ...f, training_hours: number(v) })}
          />
          <Field
            label='Enrollment closes'
            type='date'
            value={f.enrollment_closes}
            set={(v) => change({ ...f, enrollment_closes: v || undefined })}
          />
          <Choice
            label='Level'
            options={[
              'Początkujący',
              'Średniozaawansowany',
              'Zaawansowany',
              'Nauczycielski',
            ]}
            value={f.skill_level}
            set={(v) => change({ ...f, skill_level: v || undefined })}
          />
          <Field
            label='Prerequisites'
            type='long'
            value={f.prerequisites}
            set={(prerequisites) => change({ ...f, prerequisites })}
          />
          {list('Includes', f.includes, (includes) =>
            change({ ...f, includes })
          )}
          <Rows
            title='module'
            items={f.modules}
            empty={{ title: '' }}
            set={(modules) => change({ ...f, modules })}
            render={(m, update) => (
              <>
                <Field
                  label='Module title'
                  value={m.title}
                  set={(title) => update({ title })}
                />
                <Field
                  label='Hours'
                  type='number'
                  value={m.hours}
                  set={(v) => update({ hours: number(v) })}
                />
                <Field
                  label='Module description'
                  type='long'
                  value={m.description}
                  set={(description) => update({ description })}
                />
              </>
            )}
          />
          <Choice
            label='Certificate'
            value={
              f.certification?.type === 'recognized'
                ? f.certification.designation
                : f.certification?.type
            }
            options={[
              'school',
              'other',
              'RYT_200',
              'RYT_300',
              'RYT_500',
              'RYS',
              'YACEP',
            ]}
            set={(v) =>
              change({
                ...f,
                certification: !v
                  ? undefined
                  : v === 'school' || v === 'other'
                    ? { type: v }
                    : { type: 'recognized', designation: v },
              })
            }
          />
          {f.certification && f.certification.type !== 'recognized' && (
            <Field
              label='Certificate name'
              value={f.certification.name}
              set={(name) =>
                change({ ...f, certification: { ...f.certification!, name } })
              }
            />
          )}
        </>
      )}
      <div className='grid gap-2 sm:grid-cols-3'>
        <Field
          label='Full price'
          type='number'
          value={f.price}
          set={(v) => common({ price: number(v) })}
        />
        <Field
          label='Deposit'
          type='number'
          value={f.deposit_amount}
          set={(v) => common({ deposit_amount: number(v) })}
        />
        <Choice
          label='Currency'
          value={f.currency}
          options={
            f.kind === 'course'
              ? ['PLN', 'EUR', 'USD']
              : ['PLN', 'EUR', 'USD', 'GBP', 'CHF', 'CZK', 'HUF']
          }
          set={(v) => common({ currency: v || undefined })}
        />
      </div>
      {(f.price == null || !f.currency) && (
        <p className='text-sm text-muted-foreground'>
          Confirm the full price and currency. A deposit alone does not
          establish the price.
        </p>
      )}
      <p>Balance methods</p>
      {[
        'online',
        'bank_transfer',
        f.kind === 'course' ? 'cash' : 'cash_on_site',
      ].map((method) => (
        <label key={method} className='mr-3'>
          <input
            type='checkbox'
            checked={!!f.balance_payment_methods?.includes(method)}
            onChange={(e) =>
              common({
                balance_payment_methods: e.target.checked
                  ? [...(f.balance_payment_methods ?? []), method]
                  : f.balance_payment_methods?.filter((x) => x !== method),
              })
            }
          />{' '}
          {method.replace(/_/g, ' ')}
        </label>
      ))}
      {(
        ['payment_terms', 'cancellation_policy', 'important_info'] as const
      ).map((key) => (
        <Field
          key={key}
          label={key.replace(/_/g, ' ')}
          value={f[key]}
          type='long'
          set={(v) => common({ [key]: v })}
        />
      ))}
    </>
  )
}

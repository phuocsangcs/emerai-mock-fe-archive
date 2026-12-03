import { Fragment, type ChangeEvent, type ReactNode, type Ref } from 'react'
import {
  Box,
  ButtonBase,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Icon } from '@/shared/ui/Icon'

type Decide = { onAccept: () => void; onEdit?: () => void; onReject: () => void }

/** Accept / edit / reject, sitting inside a free-text answer the AI filled in. */
export function SuggestActions({ label, onAccept, onEdit, onReject }: Decide & { label: string }) {
  return (
    <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
      <Tooltip title="Chấp nhận">
        <IconButton
          size="small"
          onClick={onAccept}
          aria-label={`Chấp nhận ${label}`}
          sx={{
            bgcolor: 'ai.main',
            color: '#fff',
            width: 26,
            height: 26,
            '&:hover': { bgcolor: 'ai.main', opacity: 0.9 },
          }}
        >
          <Icon name="check" size={16} />
        </IconButton>
      </Tooltip>
      {onEdit && (
        <Tooltip title="Sửa">
          <IconButton
            size="small"
            onClick={onEdit}
            aria-label={`Sửa ${label}`}
            sx={{ width: 26, height: 26, color: 'ai.main' }}
          >
            <Icon name="edit" size={16} />
          </IconButton>
        </Tooltip>
      )}
      <Tooltip title="Bỏ qua">
        <IconButton
          size="small"
          onClick={onReject}
          aria-label={`Bỏ qua ${label}`}
          sx={{ width: 26, height: 26, color: 'text.secondary' }}
        >
          <Icon name="close" size={16} />
        </IconButton>
      </Tooltip>
    </Stack>
  )
}

const purple = {
  '& .MuiOutlinedInput-root': { bgcolor: 'ai.container', color: 'ai.main' },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'ai.main' },
}

/** Width of the label column, the same for every row of the form. */
const LABEL_W = 136

/**
 * One form row: the label on the left in a fixed column, the control on the right. `h` is the
 * height of the control's first line (40 for a text field, 32 for pills), so labels line up with it.
 */
/** A field name as shown left of its control, centred on the control's first line. */
export function RowLabel({
  label,
  required,
  h = 40,
}: {
  label: string
  required?: boolean
  h?: number
}) {
  return (
    <Typography
      variant="body2"
      component="div"
      sx={{
        fontWeight: 500,
        minHeight: h,
        display: 'flex',
        alignItems: 'center',
        lineHeight: '18px',
      }}
    >
      <span>
        {label}
        {required && (
          <Box component="span" sx={{ color: 'error.main' }}>
            {' '}
            *
          </Box>
        )}
      </span>
    </Typography>
  )
}

/**
 * Several fields on one line: the first label sits in the shared label column, the others right
 * before their own control. `cols` sets each control's track, e.g. 'max-content' for pills.
 */
export function FieldLine({
  items,
}: {
  items: { label: string; required?: boolean; control: ReactNode; col?: string; labelW?: number }[]
}) {
  const cols = items
    .map(
      (it, i) =>
        `${i === 0 ? `${LABEL_W}px` : it.labelW ? `${it.labelW}px` : 'max-content'} ${it.col ?? 'minmax(0, 1fr)'}`,
    )
    .join(' ')
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: cols, columnGap: 1.5, alignItems: 'start' }}>
      {items.map((it, i) => (
        <Fragment key={it.label}>
          <Box sx={{ pl: i === 0 ? 0 : 1.5 }}>
            <RowLabel label={it.label} required={it.required} />
          </Box>
          <Box sx={{ minWidth: 0 }}>{it.control}</Box>
        </Fragment>
      ))}
    </Box>
  )
}

export function FormRow({
  label,
  required,
  h = 40,
  children,
}: {
  label: string
  required?: boolean
  h?: number
  children: ReactNode
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: `${LABEL_W}px minmax(0, 1fr)`,
        columnGap: 1.5,
        alignItems: 'start',
      }}
    >
      <Typography
        variant="body2"
        component="div"
        sx={{
          fontWeight: 500,
          minHeight: h,
          display: 'flex',
          alignItems: 'center',
          lineHeight: '18px',
        }}
      >
        <span>
          {label}
          {required && (
            <Box component="span" sx={{ color: 'error.main' }}>
              {' '}
              *
            </Box>
          )}
        </span>
      </Typography>
      <Box sx={{ minWidth: 0 }}>{children}</Box>
    </Box>
  )
}

/** Rows side by side on a wide screen, one under the other when narrow; each column keeps its labels aligned. */
export function FormColumns({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        columnGap: 3,
        rowGap: 1.25,
        '& > *': {
          flex: '1 1 470px',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.25,
        },
      }}
    >
      {children}
    </Box>
  )
}

/** A filled field the AI wants to change after it heard more of the call. */
function UpdateLine({
  text,
  label,
  onAccept,
  onReject,
}: {
  text: string
  label: string
  onAccept: () => void
  onReject: () => void
}) {
  return (
    <Box
      sx={{
        mt: 0.5,
        px: 1,
        py: 0.5,
        borderRadius: 1,
        bgcolor: 'ai.container',
        display: 'flex',
        gap: 1,
        alignItems: 'center',
      }}
    >
      <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
        <Box component="span" sx={{ color: 'ai.main', fontWeight: 500 }}>
          AI cập nhật:{' '}
        </Box>
        {text}
      </Typography>
      <SuggestActions label={label} onAccept={onAccept} onReject={onReject} />
    </Box>
  )
}

/**
 * Text box that sizes to its content: as wide as the text (at least 240 px), then wrapping and
 * growing in height at the edge of its column. A hidden copy of the text sets the size; the
 * textarea sits on top of it in the same grid cell.
 */
function FitText({
  label,
  value,
  onChange,
  readOnly,
  tone,
  end,
  inputRef,
}: {
  label: string
  value: string
  onChange?: (v: string) => void
  readOnly?: boolean
  tone?: 'ai'
  end?: ReactNode
  inputRef?: Ref<HTMLInputElement>
}) {
  const ai = tone === 'ai'
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'flex-start',
        gap: 1,
        maxWidth: '100%',
        minWidth: 240,
        verticalAlign: 'top',
        px: 1.5,
        py: '9px',
        borderRadius: 1,
        border: 1,
        borderColor: ai ? 'ai.main' : 'rgba(0, 0, 0, 0.23)',
        bgcolor: ai ? 'ai.container' : '#fff',
        color: ai ? 'ai.main' : 'text.primary',
        '&:hover': { borderColor: ai ? 'ai.main' : 'text.primary' },
        '&:focus-within': {
          borderColor: 'primary.main',
          boxShadow: (t) => `inset 0 0 0 1px ${t.palette.primary.main}`,
        },
      }}
    >
      <Box
        sx={{
          display: 'grid',
          flex: '1 1 auto',
          minWidth: 0,
          fontSize: 14,
          lineHeight: '20px',
          '& > *': {
            gridArea: '1 / 1',
            font: 'inherit',
            lineHeight: 'inherit',
            letterSpacing: 'inherit',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            m: 0,
            p: 0,
            border: 0,
          },
        }}
      >
        <Box aria-hidden sx={{ visibility: 'hidden', minHeight: 20 }}>
          {value + ' '}
        </Box>
        <Box
          component="textarea"
          ref={inputRef as Ref<HTMLTextAreaElement>}
          rows={1}
          value={value}
          readOnly={readOnly}
          aria-label={label}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange?.(e.target.value)}
          sx={{
            width: '100%',
            height: '100%',
            resize: 'none',
            overflow: 'hidden',
            bgcolor: 'transparent',
            color: 'inherit',
            outline: 'none',
          }}
        />
      </Box>
      {end}
    </Box>
  )
}

/**
 * Plain answer field, without a label of its own (the row carries it). A select (`options`) or a
 * short value takes what the AI heard directly; `ai` tints the border while the value is the AI's.
 * A free-text field (`suggestion`) shows the AI text in purple, read-only, with accept / edit /
 * reject at its end; nothing is written until accepted. When the field already has a value, a
 * newer suggestion shows under it instead.
 */
export function AiText({
  label,
  value,
  onChange,
  suggestion,
  onAccept = () => {},
  onEdit,
  onReject = () => {},
  inputRef,
  multiline,
  options,
  ai,
  error,
  fit,
  onDraft,
}: {
  /** Accessible name; the visible label is in the row. */
  label: string
  value: string
  onChange: (v: string) => void
  /** Pending AI text, for free-text fields only. */
  suggestion?: string | null
  inputRef?: Ref<HTMLInputElement>
  multiline?: boolean
  /** Makes it a select. */
  options?: { value: string; label: string }[]
  /** The value was filled by the AI and not changed since. */
  ai?: boolean
  error?: boolean
  /**
   * Free text that sizes to its content: as wide as the text (at least 240 px), wrapping and
   * growing in height once it reaches the edge of the column.
   */
  fit?: boolean
  /** Typing into a pending AI text: the text becomes the dispatcher's own. */
  onDraft?: (v: string) => void
} & Partial<Decide>) {
  // A single-line answer stays single-line even in a growing box.
  const clean = (v: string) => (fit && !multiline ? v.replace(/\n/g, ' ') : v)
  if (fit)
    return (
      <Box>
        {suggestion && !value ? (
          <FitText
            label={label}
            value={suggestion}
            onChange={(v) => onDraft?.(clean(v))}
            tone="ai"
            end={<SuggestActions label={label} onAccept={onAccept} onReject={onReject} />}
          />
        ) : (
          <FitText
            label={label}
            value={value}
            onChange={(v) => onChange(clean(v))}
            inputRef={inputRef}
          />
        )}
        {suggestion && value && (
          <UpdateLine text={suggestion} label={label} onAccept={onAccept} onReject={onReject} />
        )}
      </Box>
    )
  if (suggestion && !value)
    return (
      <TextField
        value={suggestion}
        fullWidth
        size="small"
        multiline={multiline}
        slotProps={{
          htmlInput: { 'aria-label': label },
          input: {
            readOnly: true,
            endAdornment: (
              <InputAdornment
                position="end"
                sx={{ alignSelf: 'center', height: 'auto', maxHeight: 'none' }}
              >
                <SuggestActions
                  label={label}
                  onAccept={onAccept}
                  onEdit={onEdit}
                  onReject={onReject}
                />
              </InputAdornment>
            ),
          },
        }}
        sx={purple}
      />
    )
  return (
    <Box>
      <TextField
        value={value}
        onChange={(e) => onChange(clean(e.target.value))}
        fullWidth
        size="small"
        multiline={multiline}
        select={!!options}
        inputRef={inputRef}
        error={error}
        slotProps={{
          htmlInput: { 'aria-label': label },
          select: options ? { displayEmpty: true } : undefined,
        }}
        sx={{
          '& .MuiOutlinedInput-root': { bgcolor: '#fff' },
          '& .MuiOutlinedInput-notchedOutline': { borderColor: ai ? 'ai.main' : undefined },
        }}
      >
        {options && (
          <MenuItem value="" sx={{ color: 'text.secondary' }}>
            Chưa chọn
          </MenuItem>
        )}
        {options?.map((o) => (
          <MenuItem key={o.value} value={o.value}>
            {o.label}
          </MenuItem>
        ))}
      </TextField>
      {suggestion && (
        <UpdateLine text={suggestion} label={label} onAccept={onAccept} onReject={onReject} />
      )}
    </Box>
  )
}

/**
 * One of a few answers as pills that wrap inside their column. `mark` gets a small wand icon:
 * the AI's answer, or the suggested level.
 */
export function Pills({
  label,
  options,
  value,
  onChange,
  mark,
}: {
  label: string
  options: { value: string; label: ReactNode; hint?: string }[]
  value: string
  onChange: (v: string) => void
  mark?: string | null
}) {
  return (
    <Stack
      direction="row"
      role="radiogroup"
      aria-label={label}
      sx={{ gap: 0.5, flexWrap: 'wrap', alignItems: 'center', minHeight: 40, py: '4px' }}
    >
      {options.map((o) => {
        const on = value === o.value
        const pill = (
          <ButtonBase
            key={o.value}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            sx={{
              px: 1.25,
              height: 32,
              borderRadius: 4,
              fontSize: 13,
              border: 1,
              gap: 0.5,
              whiteSpace: 'nowrap',
              borderColor: on ? 'primary.main' : 'surface.highest',
              bgcolor: on ? 'primary.main' : '#fff',
              color: on ? '#fff' : 'text.primary',
              fontWeight: on ? 500 : 400,
            }}
          >
            {mark === o.value && <Icon name="wand_stars" size={14} />}
            {o.label}
          </ButtonBase>
        )
        return o.hint ? (
          <Tooltip key={o.value} describeChild title={o.hint}>
            {pill}
          </Tooltip>
        ) : (
          pill
        )
      })}
    </Stack>
  )
}

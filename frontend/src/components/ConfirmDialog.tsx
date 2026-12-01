
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  X,
} from 'lucide-react'

import './ConfirmDialog.css'

export type ConfirmDialogTone = 'primary' | 'danger' | 'success'

export interface ConfirmDialogOptions {
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  tone?: ConfirmDialogTone
  showCancel?: boolean
}

interface ConfirmDialogViewProps {
  options: ConfirmDialogOptions | null
  onResolve: (confirmed: boolean) => void
}

function ConfirmDialogView({
  options,
  onResolve,
}: ConfirmDialogViewProps) {
  useEffect(() => {
    if (!options) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        options.showCancel !== false
      ) {
        onResolve(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [options, onResolve])

  if (!options) return null

  const tone = options.tone ?? 'primary'
  const canCancel = options.showCancel !== false

  const Icon =
    tone === 'danger'
      ? AlertTriangle
      : tone === 'success'
        ? CheckCircle2
        : ShieldCheck

  return (
    <div
      className="civic-confirm-overlay"
      onMouseDown={(event) => {
        if (
          canCancel &&
          event.target === event.currentTarget
        ) {
          onResolve(false)
        }
      }}
    >
      <section
        className="civic-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="civic-confirm-title"
        aria-describedby="civic-confirm-description"
      >
        {canCancel && (
          <button
            type="button"
            className="civic-confirm-close"
            aria-label="Tutup konfirmasi"
            onClick={() => onResolve(false)}
          >
            <X size={19} />
          </button>
        )}

        <div className={`civic-confirm-icon ${tone}`}>
          <Icon size={27} />
        </div>

        <span className="civic-confirm-eyebrow">
          CIVICMIND • KONFIRMASI
        </span>

        <h2 id="civic-confirm-title">
          {options.title}
        </h2>

        <p id="civic-confirm-description">
          {options.description}
        </p>

        <div className="civic-confirm-actions">
          {canCancel && (
            <button
              type="button"
              className="civic-confirm-button secondary"
              onClick={() => onResolve(false)}
            >
              {options.cancelText ?? 'Batal'}
            </button>
          )}

          <button
            type="button"
            className={`civic-confirm-button ${tone}`}
            onClick={() => onResolve(true)}
            autoFocus
          >
            {options.confirmText ?? 'Ya, lanjutkan'}
          </button>
        </div>
      </section>
    </div>
  )
}

export function useConfirmDialog() {
  const [options, setOptions] =
    useState<ConfirmDialogOptions | null>(null)

  const resolverRef = useRef<
    ((confirmed: boolean) => void) | null
  >(null)

  const resolve = useCallback((confirmed: boolean) => {
    const resolver = resolverRef.current

    resolverRef.current = null
    setOptions(null)

    resolver?.(confirmed)
  }, [])

  const confirm = useCallback(
    (nextOptions: ConfirmDialogOptions) => {
      return new Promise<boolean>((promiseResolve) => {
        if (resolverRef.current) {
          resolverRef.current(false)
        }

        resolverRef.current = promiseResolve
        setOptions(nextOptions)
      })
    },
    [],
  )

  const dialog = (
    <ConfirmDialogView
      options={options}
      onResolve={resolve}
    />
  )

  return { confirm, dialog }
}

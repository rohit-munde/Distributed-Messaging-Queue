import type { ComponentProps } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

const variants = cva(
  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5',
  {
    variants: {
      variant: {
        default: 'bg-neutral-900 text-white hover:bg-neutral-700',
        outline: 'border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100',
      },
      size: { default: 'h-8', sm: 'h-7 px-2.5' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({ variant, size, className, type = 'button', ...props }: ComponentProps<'button'> & VariantProps<typeof variants>) {
  return <button type={type} className={twMerge(clsx(variants({ variant, size }), className))} {...props} />
}

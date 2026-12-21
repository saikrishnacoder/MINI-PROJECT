// Adapted from shadcn/ui's Radix Button source for Tenor's CSS tokens.
import { cva } from 'class-variance-authority'
import { clsx } from 'clsx'
import { Slot } from '@radix-ui/react-slot'

const buttonVariants = cva('ui-button', {
  variants: {
    variant: {
      default: 'ui-button--primary',
      outline: 'ui-button--outline',
      ghost: 'ui-button--ghost',
    },
    size: {
      default: 'ui-button--default',
      small: 'ui-button--small',
      icon: 'ui-button--icon',
    },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})

/** @param {import('react').ButtonHTMLAttributes<HTMLButtonElement> & import('class-variance-authority').VariantProps<typeof buttonVariants> & {asChild?: boolean}} props */
export function Button({ className, variant, size, asChild = false, type = 'button', ...props }) {
  const Component = asChild ? Slot : 'button'
  return (
    <Component
      data-slot="button"
      className={clsx(buttonVariants({ variant, size }), className)}
      type={asChild ? undefined : type}
      {...props}
    />
  )
}

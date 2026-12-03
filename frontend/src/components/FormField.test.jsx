import { render, screen } from '@testing-library/react'

import FormField from './FormField.jsx'

describe('FormField', () => {
  it('associates the label with the control and shows the error below it', () => {
    render(
      <FormField id="email" label="Email" hint="Work address." error="Enter your email address.">
        <input type="email" />
      </FormField>,
    )

    const input = screen.getByLabelText('Email')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAttribute('aria-describedby', 'email-hint email-error')

    const error = screen.getByRole('alert')
    expect(error).toHaveTextContent('Enter your email address.')
    expect(error).toHaveAttribute('id', 'email-error')
    expect(screen.getByText('Work address.')).toHaveAttribute('id', 'email-hint')
  })

  it('renders no error and no aria-invalid state without an error', () => {
    render(
      <FormField id="title" label="Title">
        <input type="text" />
      </FormField>,
    )

    const input = screen.getByLabelText('Title')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

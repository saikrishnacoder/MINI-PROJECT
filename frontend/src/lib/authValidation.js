export function emailError(value) {
  const address = value.trim()
  if (!address) return 'Enter your email address.'
  if (address.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u.test(address)) {
    return 'Enter a valid email address, such as name@example.com.'
  }
  return ''
}

export function passwordError(value, registering = false) {
  const count = Array.from(value).length
  if (registering && count < 8) return 'Use at least 8 characters.'
  if (count > 128) return 'Use no more than 128 characters.'
  const characters = Array.from(value)
  const frequencies = new Map()
  for (const character of characters) {
    frequencies.set(character, (frequencies.get(character) ?? 0) + 1)
  }
  if (registering && (frequencies.size < 4 || Math.max(...frequencies.values()) > count / 2)) {
    return 'Use at least 4 different characters and avoid excessive repetition.'
  }
  return count ? '' : 'Enter your password.'
}

export function newPassword(data) {
  const password = String(data.get('newPassword'))
  const invalid = passwordError(password, true)
  if (invalid) throw new Error(invalid)
  if (data.get('confirmation') !== password) throw new Error('Passwords do not match.')
  return password
}

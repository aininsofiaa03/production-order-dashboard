import { describe, expect, it } from 'vitest'
import { validDate } from './validation.js'

describe('due-date validation', () => {
  it('accepts valid calendar dates including leap days', () => {
    expect(validDate('2028-02-29')).toBe(true)
  })
  it('rejects invalid calendar dates', () => {
    expect(validDate('2027-02-29')).toBe(false)
    expect(validDate('2027-04-31')).toBe(false)
  })
  it('rejects malformed and non-string dates', () => {
    expect(validDate('01/10/2027')).toBe(false)
    expect(validDate(null)).toBe(false)
  })
})

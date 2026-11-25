import { z } from 'zod'

/** Same rules and messages as the Kedak shop, so both sign-up forms behave identically. */
export const loginSchema = z.object({
  email: z.email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

export const passwordRules = [
  { id: 'length', label: 'At least 8 characters', test: (value: string) => value.length >= 8 },
  { id: 'letter', label: 'At least one letter', test: (value: string) => /[A-Za-z]/.test(value) },
  { id: 'number', label: 'At least one number', test: (value: string) => /\d/.test(value) },
] as const

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.'),
  email: z.email('Enter a valid email address.'),
  password: z
    .string()
    .refine(
      (value) => passwordRules.every((rule) => rule.test(value)),
      'Use at least 8 characters, including a letter and a number.',
    ),
  acceptTerms: z.boolean().refine(Boolean, 'Please accept the terms to create an account.'),
})

export const emailSchema = z.object({ email: z.email('Enter a valid email address.') })

export type LoginFormValues = z.infer<typeof loginSchema>
export type SignupFormValues = z.infer<typeof signupSchema>

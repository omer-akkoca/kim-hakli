import { z } from 'zod';

const email = z.string().trim().email('Geçerli bir e-posta adresi girin.');
const password = z.string().min(6, 'Şifre en az 6 karakter olmalıdır.');

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Şifrenizi girin.'),
});

export const signUpSchema = z
  .object({
    email,
    password,
    passwordConfirm: z.string(),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    message: 'Şifreler eşleşmiyor.',
    path: ['passwordConfirm'],
  });

export type SignInFormValues = z.infer<typeof signInSchema>;
export type SignUpFormValues = z.infer<typeof signUpSchema>;

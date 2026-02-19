# Supabase Auth + Google SMTP (OTP Reset)

## 1. Create Gmail App Password
1. Open your Google account security settings.
2. Enable 2-Step Verification.
3. Create an App Password for mail usage.
4. Copy the 16-character password (this is your SMTP password).

## 2. Configure SMTP in Supabase
1. Open your Supabase project dashboard.
2. Go to `Authentication -> Settings -> SMTP Settings`.
3. Enable custom SMTP.
4. Use:
   - Host: `smtp.gmail.com`
   - Port: `587`
   - Username: your full Gmail address
   - Password: Gmail App Password
   - Sender email: your Gmail (or verified alias)
   - Sender name: `KPT Student Portal`
5. Save and send a test email from the dashboard.

## 3. Make Recovery Email OTP-Based
1. Go to `Authentication -> Email Templates -> Reset Password`.
2. Replace template content to include `{{ .Token }}`.
3. Example body:

```html
<h2>Password Reset OTP</h2>
<p>Your OTP is: <strong>{{ .Token }}</strong></p>
<p>This OTP will expire soon. If you did not request this, ignore this email.</p>
```

## 4. Confirm Site URL / Redirect URLs
1. Go to `Authentication -> URL Configuration`.
2. Set:
   - Site URL: your frontend domain
   - Additional Redirect URL: `https://your-domain/login?mode=reset`
3. For local development, add `http://localhost:5173/login?mode=reset`.

## 5. Frontend Flow Implemented
- `requestPasswordResetOtp(email)` sends reset email.
- User enters OTP from email.
- `resetPasswordWithOtp(email, otp, newPassword)` verifies OTP (`type: recovery`) and updates password.
- All auth methods are centralized in `src/services/authService.js`.

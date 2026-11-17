-- "Forgot password": a code texted to the account's mobile number.
ALTER TYPE "identity"."OtpPurpose" ADD VALUE 'PASSWORD_RESET';

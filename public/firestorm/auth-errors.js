const AUTH_ERROR_MESSAGES = {
    'auth/email-already-in-use': 'An account already uses this email. Sign in instead, or use password reset.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/user-disabled': 'This account is disabled. Contact support for help.',
    'auth/weak-password': 'Choose a stronger password with at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Wait a little while, then try again.',
    'auth/network-request-failed': 'Could not reach the sign-in service. Check your connection and try again.',
    'auth/popup-closed-by-user': 'The Google sign-in window was closed before sign-in finished.',
    'auth/unauthorized-domain': "This website is not authorized for sign-in. Add this site's domain to Firebase Authentication > Settings > Authorized domains, then retry.",
    'auth/operation-not-allowed': 'This sign-in method is not enabled. Contact support.',
    'auth/account-exists-with-different-credential': 'This email already has an account with another sign-in method. Sign in with that method first.',
};

export function getAuthErrorMessage(error) {
    if (error && typeof error === 'object' && typeof error.code === 'string') {
        return AUTH_ERROR_MESSAGES[error.code] || 'Sign-in could not be completed. Try again or contact support.';
    }
    if (error instanceof Error && error.message) return error.message;
    return 'Sign-in could not be completed. Try again or contact support.';
}

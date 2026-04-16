/**
 * Password Reset Email Templates
 * For SaaS multi-tenant application
 */

/**
 * Generate password reset request email HTML
 * @param {Object} params - Template parameters
 * @param {string} params.userName - User's name
 * @param {string} params.resetLink - Password reset link
 * @param {string} params.companyName - Company name (default: 'Accula')
 * @param {string} params.companyLogo - Optional presigned URL for company logo
 * @param {string} params.primaryColor - Optional brand color (default: '#0078d4')
 */
export const passwordResetRequestTemplate = ({
    userName,
    resetLink,
    companyName = 'Accula',
    companyLogo = null,
    primaryColor = '#0078d4'
}) => `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 0; background-color: #f4f5f7;">
    <div style="max-width: 480px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, ${primaryColor} 0%, ${primaryColor}dd 100%); padding: 32px; text-align: center;">
            ${companyLogo ? `<img src="${companyLogo}" alt="${companyName}" style="height: 40px; width: auto; object-fit: contain; margin-bottom: 16px;" />` : ''}
            <h1 style="color: white; margin: 0; font-size: 24px; font-weight: 600;">Reset Your Password</h1>
        </div>
        
        <!-- Content -->
        <div style="padding: 32px;">
            <p style="color: #374151; font-size: 16px; line-height: 1.6; margin: 0 0 20px;">
                Hi ${userName || 'there'},
            </p>
            <p style="color: #374151; font-size: 16px; line-height: 1.6; margin: 0 0 24px;">
                We received a request to reset your password. Click the button below to create a new password:
            </p>
            
            <!-- Button -->
            <div style="text-align: center; margin: 32px 0;">
                <a href="${resetLink}" 
                   style="display: inline-block; background: ${primaryColor}; color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">
                    Reset Password
                </a>
            </div>
            
            <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 24px 0 0;">
                This link will expire in <strong>1 hour</strong>. If you didn't request this, you can safely ignore this email.
            </p>
            
            <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
            
            <p style="color: #9ca3af; font-size: 12px; line-height: 1.5; margin: 0;">
                If the button doesn't work, copy and paste this link into your browser:<br>
                <a href="${resetLink}" style="color: ${primaryColor}; word-break: break-all;">${resetLink}</a>
            </p>
        </div>
        
        <!-- Footer -->
        <div style="background: #f9fafb; padding: 20px; text-align: center;">
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                © ${new Date().getFullYear()} ${companyName}. All rights reserved.
            </p>
        </div>
    </div>
</body>
</html>
`;

/**
 * Generate password reset success confirmation email HTML
 * @param {Object} params - Template parameters
 * @param {string} params.userName - User's name
 * @param {string} params.companyName - Company name (default: 'Accula')
 * @param {string} params.companyLogo - Optional presigned URL for company logo
 * @param {string} params.primaryColor - Optional brand color (default: '#059669')
 */
export const passwordResetSuccessTemplate = ({
    userName,
    companyName = 'Accula',
    companyLogo = null,
    primaryColor = '#059669'
}) => `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 0; background-color: #f4f5f7;">
    <div style="max-width: 480px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, ${primaryColor} 0%, ${primaryColor}dd 100%); padding: 32px; text-align: center;">
            ${companyLogo ? `<img src="${companyLogo}" alt="${companyName}" style="height: 40px; width: auto; object-fit: contain; margin-bottom: 16px;" />` : ''}
            <h1 style="color: white; margin: 0; font-size: 24px; font-weight: 600;">Password Changed ✓</h1>
        </div>
        
        <!-- Content -->
        <div style="padding: 32px;">
            <p style="color: #374151; font-size: 16px; line-height: 1.6; margin: 0 0 20px;">
                Hi ${userName || 'there'},
            </p>
            <p style="color: #374151; font-size: 16px; line-height: 1.6; margin: 0 0 24px;">
                Your password has been successfully changed. You can now log in with your new password.
            </p>
            
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin: 24px 0;">
                <p style="color: #166534; font-size: 14px; margin: 0;">
                    <strong>Security Tip:</strong> Never share your password with anyone. We will never ask for your password via email.
                </p>
            </div>
            
            <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 24px 0 0;">
                If you didn't make this change, please <a href="mailto:support@accula.in" style="color: ${primaryColor};">contact support</a> immediately.
            </p>
        </div>
        
        <!-- Footer -->
        <div style="background: #f9fafb; padding: 20px; text-align: center;">
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                © ${new Date().getFullYear()} ${companyName}. All rights reserved.
            </p>
        </div>
    </div>
</body>
</html>
`;

export default {
    passwordResetRequestTemplate,
    passwordResetSuccessTemplate
};

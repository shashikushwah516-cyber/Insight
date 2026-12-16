import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  User,
  Edit3,
  CheckCircle2,
  AlertCircle,
  Lock,
  Mail,
  Phone,
  Shield,
  Sliders,
  History,
  AlertTriangle,
  X,
  Save,
  Loader2,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useExamStore } from '../../store/useExamStore';
import { useAnnouncerStore } from '../../store/useAnnouncerStore';
import { getDataSource } from '../../services/dataSource';
import { soundEffects } from '../../utils/soundEffects';
import type { AccessibilityPreference, ProfileChangeAuditEntry } from '../../../shared/types';

interface StudentProfileViewProps {
  onReturnToCatalog: () => void;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({ onReturnToCatalog }) => {
  const {
    currentStudent,
    updateProfile,
    sendProfileEmailOtp,
    changeProfileEmail,
    changeProfilePhone,
    changeProfilePassword,
    deactivateAccount,
  } = useAuthStore();
  const { setSettingsOpen } = useExamStore();
  const { announce } = useAnnouncerStore();

  // Basic details edit state
  const [isEditingBasic, setIsEditingBasic] = useState(false);
  const [name, setName] = useState(currentStudent?.name ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'hi'>(
    currentStudent?.preferredLanguage ?? 'en'
  );
  const [accessibilityPreference, setAccessibilityPreference] = useState<AccessibilityPreference>(
    currentStudent?.accessibilityPreference ?? 'Standard'
  );
  const [basicSaving, setBasicSaving] = useState(false);
  const [basicError, setBasicError] = useState('');
  const [basicSuccess, setBasicSuccess] = useState('');

  // Phone change state
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [phoneValue, setPhoneValue] = useState(currentStudent?.phone ?? '');
  const [phonePassword, setPhonePassword] = useState('');
  const [phoneSaving, setPhoneSaving] = useState(false);
  const [phoneFeedback, setPhoneFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Email change state
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpToken, setEmailOtpToken] = useState('');
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Password change state
  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Deactivate account state
  const [showDeactivate, setShowDeactivate] = useState(false);
  const [deactivatePassword, setDeactivatePassword] = useState('');
  const [deactivateConfirmText, setDeactivateConfirmText] = useState('');
  const [deactivating, setDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useState('');

  // Audit history
  const [auditEntries, setAuditEntries] = useState<ProfileChangeAuditEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(true);

  const loadAudit = async () => {
    setAuditLoading(true);
    try {
      const { entries } = await getDataSource().auth.getProfileAudit();
      setAuditEntries(entries);
    } catch {
      setAuditEntries([]);
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    void loadAudit();
  }, []);

  useEffect(() => {
    if (!isEditingBasic && currentStudent) {
      setName(currentStudent.name);
      setPreferredLanguage(currentStudent.preferredLanguage ?? 'en');
      setAccessibilityPreference(currentStudent.accessibilityPreference ?? 'Standard');
    }
    if (!isEditingPhone && currentStudent) {
      setPhoneValue(currentStudent.phone ?? '');
    }
  }, [currentStudent, isEditingBasic, isEditingPhone]);

  if (!currentStudent) return null;

  const handleCancelBasic = () => {
    setName(currentStudent.name);
    setPreferredLanguage(currentStudent.preferredLanguage ?? 'en');
    setAccessibilityPreference(currentStudent.accessibilityPreference ?? 'Standard');
    setBasicError('');
    setIsEditingBasic(false);
    announce('Profile editing cancelled.', 'polite', true);
  };

  const handleSaveBasic = async (e: React.FormEvent) => {
    e.preventDefault();
    setBasicError('');
    setBasicSuccess('');

    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      setBasicError('Display name must be between 2 and 80 characters.');
      return;
    }

    setBasicSaving(true);
    try {
      const res = await updateProfile({
        name: trimmed,
        preferredLanguage,
        accessibilityPreference,
      });
      if (!res.ok) {
        setBasicError(res.message || 'Could not update profile.');
        return;
      }
      setIsEditingBasic(false);
      setBasicSuccess('Your personal details have been saved and synced.');
      void loadAudit();
    } finally {
      setBasicSaving(false);
    }
  };

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneFeedback(null);
    const cleaned = phoneValue.trim();
    if (!/^\+?[0-9\s\-()]{7,20}$/.test(cleaned)) {
      setPhoneFeedback({ type: 'err', text: 'Enter a valid phone number (7 to 20 digits).' });
      return;
    }
    if (!phonePassword) {
      setPhoneFeedback({ type: 'err', text: 'Enter your current password to confirm this change.' });
      return;
    }

    setPhoneSaving(true);
    try {
      const res = await changeProfilePhone(cleaned, phonePassword);
      if (!res.ok) {
        setPhoneFeedback({ type: 'err', text: res.message || 'Failed to update phone number.' });
        return;
      }
      setIsEditingPhone(false);
      setPhonePassword('');
      setPhoneFeedback({ type: 'ok', text: 'Phone number updated and verified.' });
      announce('Phone number updated successfully.', 'assertive', true);
      void loadAudit();
    } finally {
      setPhoneSaving(false);
    }
  };

  const handleSendEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailFeedback(null);
    const clean = newEmail.trim().toLowerCase();
    if (!clean.endsWith('@gmail.com') && !clean.endsWith('@googlemail.com')) {
      setEmailFeedback({ type: 'err', text: 'Email updates require a valid @gmail.com address.' });
      return;
    }
    if (!emailPassword) {
      setEmailFeedback({ type: 'err', text: 'Enter your current password to continue.' });
      return;
    }

    setEmailSaving(true);
    try {
      const res = await sendProfileEmailOtp(clean, emailPassword);
      setEmailOtpSent(true);
      setEmailOtpToken(res.verificationToken);
      setEmailFeedback({
        type: 'ok',
        text: res.devCode
          ? `Verification code sent (Dev OTP: ${res.devCode}).`
          : 'A 6-digit verification code has been sent to your new email.',
      });
      announce('Verification code sent to your new email address.', 'assertive', true);
    } catch (err: any) {
      setEmailFeedback({ type: 'err', text: err?.message || 'Could not send verification code.' });
    } finally {
      setEmailSaving(false);
    }
  };

  const handleVerifyAndSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailFeedback(null);
    if (emailOtpCode.trim().length !== 6) {
      setEmailFeedback({ type: 'err', text: 'Enter the 6-digit verification code.' });
      return;
    }
    setEmailSaving(true);
    try {
      const res = await changeProfileEmail(newEmail.trim().toLowerCase(), emailOtpCode.trim(), emailOtpToken);
      if (!res.ok) {
        setEmailFeedback({ type: 'err', text: res.message || 'Invalid verification code.' });
        return;
      }
      setIsEditingEmail(false);
      setNewEmail('');
      setEmailPassword('');
      setEmailOtpSent(false);
      setEmailOtpCode('');
      setEmailOtpToken('');
      setEmailFeedback({ type: 'ok', text: 'Verified email address updated successfully.' });
      announce('Email address updated successfully.', 'assertive', true);
      void loadAudit();
    } finally {
      setEmailSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (!currentPassword) {
      setPasswordFeedback({ type: 'err', text: 'Current password is required.' });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordFeedback({ type: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({ type: 'err', text: 'New password and confirmation do not match.' });
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await changeProfilePassword(currentPassword, newPassword);
      if (!res.ok) {
        setPasswordFeedback({ type: 'err', text: res.message || 'Password update failed.' });
        return;
      }
      setIsEditingPassword(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordFeedback({ type: 'ok', text: 'Password updated. Older sessions were signed out.' });
      announce('Your password has been changed successfully.', 'assertive', true);
      void loadAudit();
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleDeactivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeactivateError('');
    if (deactivateConfirmText.trim() !== 'DEACTIVATE') {
      setDeactivateError('Type DEACTIVATE in uppercase to confirm account deactivation.');
      return;
    }
    if (!deactivatePassword) {
      setDeactivateError('Enter your current password to confirm.');
      return;
    }

    setDeactivating(true);
    try {
      const res = await deactivateAccount(deactivatePassword);
      if (!res.ok) {
        setDeactivateError(res.message || 'Could not deactivate account.');
        return;
      }
      announce('Your account has been deactivated.', 'assertive', true);
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <main
      id="main-content"
      role="main"
      tabIndex={-1}
      aria-label="My Profile and Personal Details"
      className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-6 space-y-6 outline-none text-theme-text"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundEffects.playNavigate();
              onReturnToCatalog();
            }}
            className="px-3.5 py-2 rounded-lg border-2 border-theme-border bg-theme-surface hover:border-theme-primary text-theme-text font-bold text-sm flex items-center gap-2 transition"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Tests</span>
          </button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              My Profile &amp; Personal Details
            </h1>
            <p className="text-sm text-theme-text-secondary">
              Manage your candidate display details, security credentials, and accessibility profile.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="px-4 py-2 rounded-lg border-2 border-theme-primary bg-theme-primary text-theme-primary-text font-bold text-sm flex items-center gap-2 hover:bg-theme-primary-hover transition"
        >
          <Sliders className="w-4 h-4" aria-hidden="true" />
          <span>Accessibility Preferences</span>
        </button>
      </div>

      {/* Section 1: Editable Personal Details + Read-Only Official Identity */}
      <section
        aria-labelledby="profile-identity-heading"
        className="bg-theme-surface border border-theme-border rounded-xl p-5 sm:p-6 shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-theme-border pb-4">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-theme-primary" aria-hidden="true" />
            <h2 id="profile-identity-heading" className="text-lg font-bold">
              Candidate Identity &amp; Display Details
            </h2>
          </div>

          {!isEditingBasic ? (
            <button
              type="button"
              onClick={() => {
                setBasicSuccess('');
                setBasicError('');
                setIsEditingBasic(true);
              }}
              className="px-3.5 py-1.5 rounded-lg border border-theme-primary text-theme-primary hover:bg-theme-primary hover:text-theme-primary-text font-bold text-sm flex items-center gap-1.5 transition"
            >
              <Edit3 className="w-4 h-4" aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
          ) : null}
        </div>

        {basicSuccess && (
          <div
            role="status"
            className="p-3 rounded-lg border border-emerald-600/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{basicSuccess}</span>
          </div>
        )}
        {basicError && (
          <div
            role="alert"
            className="p-3 rounded-lg border border-red-600/40 bg-red-500/10 text-red-700 dark:text-red-300 text-sm font-semibold flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{basicError}</span>
          </div>
        )}

        {isEditingBasic ? (
          <form onSubmit={handleSaveBasic} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="profile-name" className="block text-sm font-bold mb-1">
                  Display Name <span className="text-theme-danger">*</span>
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={80}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border-2 border-theme-border bg-theme-bg text-theme-text font-medium text-sm"
                />
                <p className="text-xs text-theme-text-secondary mt-1">
                  Shown on dashboard, exam header, and score reports (2–80 characters).
                </p>
              </div>

              <div>
                <label htmlFor="profile-language" className="block text-sm font-bold mb-1">
                  Preferred Interface &amp; Voice Language
                </label>
                <select
                  id="profile-language"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as 'en' | 'hi')}
                  className="w-full px-3.5 py-2.5 rounded-lg border-2 border-theme-border bg-theme-bg text-theme-text font-medium text-sm"
                >
                  <option value="en">English (en)</option>
                  <option value="hi">Hindi / हिन्दी (hi)</option>
                </select>
              </div>

              <div>
                <label htmlFor="profile-a11y-pref" className="block text-sm font-bold mb-1">
                  Primary Assistive Profile
                </label>
                <select
                  id="profile-a11y-pref"
                  value={accessibilityPreference}
                  onChange={(e) => setAccessibilityPreference(e.target.value as AccessibilityPreference)}
                  className="w-full px-3.5 py-2.5 rounded-lg border-2 border-theme-border bg-theme-bg text-theme-text font-medium text-sm"
                >
                  <option value="Screen Reader">Screen Reader</option>
                  <option value="High Contrast">High Contrast</option>
                  <option value="Low Vision">Low Vision</option>
                  <option value="Standard">Standard</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={basicSaving}
                className="px-5 py-2 rounded-lg bg-theme-primary text-theme-primary-text font-bold text-sm flex items-center gap-2 hover:bg-theme-primary-hover disabled:opacity-60 transition"
              >
                {basicSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{basicSaving ? 'Saving...' : 'Save Changes'}</span>
              </button>
              <button
                type="button"
                onClick={handleCancelBasic}
                disabled={basicSaving}
                className="px-4 py-2 rounded-lg border border-theme-border bg-theme-bg font-bold text-sm flex items-center gap-1.5 hover:bg-theme-surface-elevated transition"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Cancel</span>
              </button>
            </div>
          </form>
        ) : (
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="p-3.5 rounded-lg border border-theme-border bg-theme-bg">
              <dt className="text-xs font-semibold uppercase tracking-wide text-theme-text-secondary">
                Display Name
              </dt>
              <dd className="mt-1 font-bold text-base">{currentStudent.name}</dd>
            </div>

            <div className="p-3.5 rounded-lg border border-theme-border bg-theme-bg">
              <dt className="text-xs font-semibold uppercase tracking-wide text-theme-text-secondary flex items-center gap-1">
                Official Roll Number <Lock className="w-3 h-3" aria-hidden="true" />
              </dt>
              <dd className="mt-1 font-mono font-bold text-base">{currentStudent.rollNumber}</dd>
              <p className="text-[11px] text-theme-text-secondary mt-0.5">Read-only institutional ID</p>
            </div>

            <div className="p-3.5 rounded-lg border border-theme-border bg-theme-bg">
              <dt className="text-xs font-semibold uppercase tracking-wide text-theme-text-secondary">
                Preferred Language
              </dt>
              <dd className="mt-1 font-bold">
                {currentStudent.preferredLanguage === 'hi' ? 'Hindi (hi)' : 'English (en)'}
              </dd>
            </div>

            <div className="p-3.5 rounded-lg border border-theme-border bg-theme-bg">
              <dt className="text-xs font-semibold uppercase tracking-wide text-theme-text-secondary">
                Assistive Profile
              </dt>
              <dd className="mt-1 font-bold">{currentStudent.accessibilityPreference || 'Standard'}</dd>
            </div>

            <div className="p-3.5 rounded-lg border border-theme-border bg-theme-bg">
              <dt className="text-xs font-semibold uppercase tracking-wide text-theme-text-secondary flex items-center gap-1">
                Candidate ID <Lock className="w-3 h-3" aria-hidden="true" />
              </dt>
              <dd className="mt-1 font-mono text-xs break-all">{currentStudent.id}</dd>
            </div>

            <div className="p-3.5 rounded-lg border border-theme-border bg-theme-bg">
              <dt className="text-xs font-semibold uppercase tracking-wide text-theme-text-secondary flex items-center gap-1">
                Registered On <Lock className="w-3 h-3" aria-hidden="true" />
              </dt>
              <dd className="mt-1 font-semibold">
                {currentStudent.createdAt
                  ? new Date(currentStudent.createdAt).toLocaleDateString()
                  : 'Verified Member'}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* Section 2: Verified Contact & Security Credentials */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Email Card */}
        <section
          aria-labelledby="profile-email-heading"
          className="bg-theme-surface border border-theme-border rounded-xl p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-theme-primary" aria-hidden="true" />
              <h2 id="profile-email-heading" className="text-base font-bold">
                Verified Email Address
              </h2>
            </div>
            {!isEditingEmail && (
              <button
                type="button"
                onClick={() => {
                  setEmailFeedback(null);
                  setEmailOtpSent(false);
                  setIsEditingEmail(true);
                }}
                className="text-xs font-bold text-theme-primary hover:underline"
              >
                Change Email
              </button>
            )}
          </div>

          <p className="text-sm font-mono bg-theme-bg px-3 py-2 rounded-lg border border-theme-border break-all">
            {currentStudent.email}
          </p>

          {emailFeedback && (
            <div
              role={emailFeedback.type === 'err' ? 'alert' : 'status'}
              className={`p-2.5 rounded-lg text-xs font-semibold border ${
                emailFeedback.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-300'
              }`}
            >
              {emailFeedback.text}
            </div>
          )}

          {isEditingEmail && !emailOtpSent && (
            <form onSubmit={handleSendEmailOtp} className="space-y-3 pt-1">
              <div>
                <label htmlFor="profile-new-email" className="block text-xs font-bold mb-1">
                  New Google Mail Address
                </label>
                <input
                  id="profile-new-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="newname@gmail.com"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-sm"
                />
              </div>
              <div>
                <label htmlFor="profile-email-pw" className="block text-xs font-bold mb-1">
                  Current Password (Re-authentication)
                </label>
                <input
                  id="profile-email-pw"
                  type="password"
                  value={emailPassword}
                  onChange={(e) => setEmailPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={emailSaving}
                  className="px-4 py-2 rounded-lg bg-theme-primary text-theme-primary-text font-bold text-xs"
                >
                  {emailSaving ? 'Sending OTP...' : 'Send Verification OTP'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingEmail(false)}
                  className="px-3 py-2 rounded-lg border border-theme-border text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {isEditingEmail && emailOtpSent && (
            <form onSubmit={handleVerifyAndSaveEmail} className="space-y-3 pt-1">
              <div>
                <label htmlFor="profile-email-otp" className="block text-xs font-bold mb-1">
                  6-Digit OTP sent to {newEmail}
                </label>
                <input
                  id="profile-email-otp"
                  type="text"
                  value={emailOtpCode}
                  onChange={(e) => setEmailOtpCode(e.target.value)}
                  maxLength={6}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-sm font-mono tracking-widest"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={emailSaving}
                  className="px-4 py-2 rounded-lg bg-theme-primary text-theme-primary-text font-bold text-xs"
                >
                  {emailSaving ? 'Verifying...' : 'Verify & Update Email'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingEmail(false);
                    setEmailOtpSent(false);
                  }}
                  className="px-3 py-2 rounded-lg border border-theme-border text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Phone Card */}
        <section
          aria-labelledby="profile-phone-heading"
          className="bg-theme-surface border border-theme-border rounded-xl p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Phone className="w-5 h-5 text-theme-primary" aria-hidden="true" />
              <h2 id="profile-phone-heading" className="text-base font-bold">
                Phone Number
              </h2>
            </div>
            {!isEditingPhone && (
              <button
                type="button"
                onClick={() => {
                  setPhoneFeedback(null);
                  setIsEditingPhone(true);
                }}
                className="text-xs font-bold text-theme-primary hover:underline"
              >
                {currentStudent.phone ? 'Update Phone' : 'Add Phone'}
              </button>
            )}
          </div>

          <p className="text-sm font-mono bg-theme-bg px-3 py-2 rounded-lg border border-theme-border">
            {currentStudent.phone || 'Not provided'}
          </p>

          {phoneFeedback && (
            <div
              role={phoneFeedback.type === 'err' ? 'alert' : 'status'}
              className={`p-2.5 rounded-lg text-xs font-semibold border ${
                phoneFeedback.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-300'
              }`}
            >
              {phoneFeedback.text}
            </div>
          )}

          {isEditingPhone && (
            <form onSubmit={handleSavePhone} className="space-y-3 pt-1">
              <div>
                <label htmlFor="profile-phone-input" className="block text-xs font-bold mb-1">
                  Phone Number (with country code)
                </label>
                <input
                  id="profile-phone-input"
                  type="tel"
                  value={phoneValue}
                  onChange={(e) => setPhoneValue(e.target.value)}
                  placeholder="+91 90000 00000"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-sm"
                />
              </div>
              <div>
                <label htmlFor="profile-phone-pw" className="block text-xs font-bold mb-1">
                  Current Password (Re-authentication)
                </label>
                <input
                  id="profile-phone-pw"
                  type="password"
                  value={phonePassword}
                  onChange={(e) => setPhonePassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={phoneSaving}
                  className="px-4 py-2 rounded-lg bg-theme-primary text-theme-primary-text font-bold text-xs"
                >
                  {phoneSaving ? 'Saving...' : 'Save Phone'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingPhone(false);
                    setPhonePassword('');
                  }}
                  className="px-3 py-2 rounded-lg border border-theme-border text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Section 3: Password Change */}
      <section
        aria-labelledby="profile-security-heading"
        className="bg-theme-surface border border-theme-border rounded-xl p-5 sm:p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-theme-primary" aria-hidden="true" />
            <h2 id="profile-security-heading" className="text-base font-bold">
              Account Password &amp; Session Security
            </h2>
          </div>
          {!isEditingPassword && (
            <button
              type="button"
              onClick={() => {
                setPasswordFeedback(null);
                setIsEditingPassword(true);
              }}
              className="px-3.5 py-1.5 rounded-lg border border-theme-border hover:border-theme-primary text-xs font-bold"
            >
              Change Password
            </button>
          )}
        </div>

        {passwordFeedback && (
          <div
            role={passwordFeedback.type === 'err' ? 'alert' : 'status'}
            className={`p-3 rounded-lg text-sm font-semibold border ${
              passwordFeedback.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-300'
            }`}
          >
            {passwordFeedback.text}
          </div>
        )}

        {isEditingPassword && (
          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="cur-pw" className="block text-xs font-bold mb-1">
                Current Password
              </label>
              <input
                id="cur-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-sm"
              />
            </div>
            <div>
              <label htmlFor="new-pw" className="block text-xs font-bold mb-1">
                New Password (8+ chars)
              </label>
              <input
                id="new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                required
                className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-sm"
              />
            </div>
            <div>
              <label htmlFor="conf-pw" className="block text-xs font-bold mb-1">
                Confirm New Password
              </label>
              <input
                id="conf-pw"
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                minLength={8}
                required
                className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-sm"
              />
            </div>
            <div className="sm:col-span-3 flex gap-2 pt-1">
              <button
                type="submit"
                disabled={passwordSaving}
                className="px-4 py-2 rounded-lg bg-theme-primary text-theme-primary-text font-bold text-xs"
              >
                {passwordSaving ? 'Updating...' : 'Update Password'}
              </button>
              <button
                type="button"
                onClick={() => setIsEditingPassword(false)}
                className="px-3 py-2 rounded-lg border border-theme-border text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Section 4: Profile Change Audit History */}
      <section
        aria-labelledby="profile-audit-heading"
        className="bg-theme-surface border border-theme-border rounded-xl p-5 sm:p-6 shadow-sm space-y-3"
      >
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-theme-primary" aria-hidden="true" />
          <h2 id="profile-audit-heading" className="text-base font-bold">
            Profile Change Audit History
          </h2>
        </div>

        {auditLoading ? (
          <p className="text-sm text-theme-text-secondary">Loading audit history...</p>
        ) : auditEntries.length === 0 ? (
          <p className="text-sm text-theme-text-secondary">No profile modifications recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-theme-border text-theme-text-secondary">
                  <th scope="col" className="py-2 pr-4 font-bold">Date &amp; Time</th>
                  <th scope="col" className="py-2 pr-4 font-bold">Action</th>
                  <th scope="col" className="py-2 pr-4 font-bold">Changed Fields</th>
                  <th scope="col" className="py-2 font-bold">Actor</th>
                </tr>
              </thead>
              <tbody>
                {auditEntries.map((entry) => (
                  <tr key={entry.id} className="border-b border-theme-border/50">
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {new Date(entry.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 pr-4 font-semibold">{entry.action}</td>
                    <td className="py-2 pr-4 font-mono text-xs">
                      {entry.changedFields.join(', ') || '—'}
                    </td>
                    <td className="py-2">{entry.actorRole}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 5: Account Deactivation */}
      <section
        aria-labelledby="profile-deactivate-heading"
        className="bg-theme-surface border border-red-600/40 rounded-xl p-5 sm:p-6 shadow-sm space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-theme-danger">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            <h2 id="profile-deactivate-heading" className="text-base font-bold">
              Account Deactivation
            </h2>
          </div>
          {!showDeactivate && (
            <button
              type="button"
              onClick={() => setShowDeactivate(true)}
              className="px-3 py-1.5 rounded-lg border border-red-600/50 text-theme-danger text-xs font-bold hover:bg-red-500/10"
            >
              Request Deactivation
            </button>
          )}
        </div>
        <p className="text-xs sm:text-sm text-theme-text-secondary">
          Deactivating your account signs you out and prevents future logins until an administrator restores it.
          Examination attempt records are retained per institutional academic integrity policy.
        </p>

        {showDeactivate && (
          <form onSubmit={handleDeactivate} className="space-y-3 pt-2 border-t border-theme-border">
            {deactivateError && (
              <div role="alert" className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/40 text-xs font-semibold text-theme-danger">
                {deactivateError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="deact-pw" className="block text-xs font-bold mb-1">
                  Current Password
                </label>
                <input
                  id="deact-pw"
                  type="password"
                  value={deactivatePassword}
                  onChange={(e) => setDeactivatePassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-sm"
                />
              </div>
              <div>
                <label htmlFor="deact-confirm" className="block text-xs font-bold mb-1">
                  Type DEACTIVATE to confirm
                </label>
                <input
                  id="deact-confirm"
                  type="text"
                  value={deactivateConfirmText}
                  onChange={(e) => setDeactivateConfirmText(e.target.value)}
                  placeholder="DEACTIVATE"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-sm font-mono"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={deactivating}
                className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white font-bold text-xs"
              >
                {deactivating ? 'Deactivating...' : 'Confirm Account Deactivation'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeactivate(false);
                  setDeactivateError('');
                }}
                className="px-3 py-2 rounded-lg border border-theme-border text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
};

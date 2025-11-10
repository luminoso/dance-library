import React from 'react';
import { useTranslation } from '../../i18n';
import { useAppContext } from '../../context/AppContext';

const AuditLogView: React.FC = () => {
  const { t, language } = useTranslation();
  const { state } = useAppContext();
  const { auditLog: logs } = state;

  const translateAction = (action: string): string => {
    // This is a simple parser. A more robust solution might involve the backend sending keys and params.
    let match;

    // Video operations
    match = action.match(/^Uploaded video for dance: (.*)\.$/);
    if (match) return t('auditLog.uploadedVideo', { danceName: match[1] });

    match = action.match(/^Updated video: (.*?)\. Changes: (.*)\.$/);
    if (match) {
      return `${t('auditLog.updatedVideo', { danceName: match[1] })}. Changes: ${match[2]}`;
    }

    match = action.match(/^Updated video: (.*)\.$/);
    if (match) return t('auditLog.updatedVideo', { danceName: match[1] });

    match = action.match(/^Deleted video for dance: (.*)\.$/);
    if (match) return t('auditLog.deletedVideo', { danceName: match[1] });

    // Tag operations with counts
    match = action.match(/^Renamed (dance|move) tag from "(.*)" to "(.*)" \(affected (\d+) (.*?)\)\.$/);
    if (match) return `Renamed ${match[1]} tag from "${match[2]}" to "${match[3]}" (affected ${match[4]} ${match[5]})`;

    match = action.match(/^Renamed (dance|move) tag from "(.*)" to "(.*)"\.$/);
    if (match) return t('auditLog.renamedTag', { tagType: match[1], oldName: match[2], newName: match[3] });

    match = action.match(/^Merged (dance|move) tag "(.*)" into "(.*)" \(affected (\d+) (.*?)\)\.$/);
    if (match) return `Merged ${match[1]} tag "${match[2]}" into "${match[3]}" (affected ${match[4]} ${match[5]})`;

    match = action.match(/^Merged (dance|move) tag "(.*)" into "(.*)"\.$/);
    if (match) return t('auditLog.mergedTag', { tagType: match[1], sourceName: match[2], targetName: match[3] });

    match = action.match(/^Deleted (dance|move) tag: "(.*)" \(deleted (\d+) (.*?)\)\.$/);
    if (match) return `Deleted ${match[1]} tag: "${match[2]}" (deleted ${match[3]} ${match[4]})`;

    match = action.match(/^Deleted (dance|move) tag "(.*)"\.$/);
    if (match) return t('auditLog.deletedTag', { tagType: match[1], tagName: match[2] });

    // Category operations with counts
    match = action.match(/^Renamed (class|event) category from "(.*)" to "(.*)" \(affected (\d+) video\(s\)\)\.$/);
    if (match) return `Renamed ${match[1]} category from "${match[2]}" to "${match[3]}" (affected ${match[4]} video(s))`;

    match = action.match(/^Renamed (class|event) category from "(.*)" to "(.*)"\.$/);
    if (match) return t('auditLog.renamedCategory', { categoryType: match[1], oldName: match[2], newName: match[3] });

    match = action.match(/^Merged (class|event) category "(.*)" into "(.*)" \(affected (\d+) video\(s\)\)\.$/);
    if (match) return `Merged ${match[1]} category "${match[2]}" into "${match[3]}" (affected ${match[4]} video(s))`;

    match = action.match(/^Merged (class|event) category "(.*)" into "(.*)"\.$/);
    if (match) return t('auditLog.mergedCategory', { categoryType: match[1], sourceName: match[2], targetName: match[3] });

    match = action.match(/^Deleted (class|event) category: "(.*)" \(removed from (\d+) video\(s\)\)\.$/);
    if (match) return `Deleted ${match[1]} category: "${match[2]}" (removed from ${match[3]} video(s))`;

    match = action.match(/^Deleted (class|event) category "(.*)"\.$/);
    if (match) return t('auditLog.deletedCategory', { categoryType: match[1], tagName: match[2] });

    // User approval/rejection with status changes
    match = action.match(/^Approved user: (.*) \((.*)\)\. Status changed from "pending" to "approved"\.$/);
    if (match) return `Approved user: ${match[1]} (${match[2]}). Status changed from "pending" to "approved"`;

    match = action.match(/^Approved user account for '(.*)'\.$/);
    if (match) return t('auditLog.approvedUser', { userName: match[1] });

    match = action.match(/^Approved user: (.*) \((.*)\)$/);
    if (match) return `Approved user: ${match[1]} (${match[2]})`;

    match = action.match(/^Rejected user: (.*) \((.*)\)$/);
    if (match) return `Rejected user: ${match[1]} (${match[2]})`;

    match = action.match(/^Rejected user account for '(.*)'\.$/);
    if (match) return t('auditLog.rejectedUser', { userName: match[1] });

    match = action.match(/^Promoted user to admin: (.*)$/);
    if (match) return `Promoted user to admin: ${match[1]}`;

    match = action.match(/^Promoted user '(.*)' to admin\.$/);
    if (match) return t('auditLog.promotedUser', { userName: match[1] });

    match = action.match(/^Demoted user from admin: (.*)$/);
    if (match) return `Demoted user from admin: ${match[1]}`;

    match = action.match(/^Demoted admin '(.*)' to user\.$/);
    if (match) return t('auditLog.demotedUser', { userName: match[1] });

    // New taxonomy entries
    match = action.match(/^Added new dance type: "(.*)" \(via video upload\)\.$/);
    if (match) return `Added new dance type: "${match[1]}" (via video upload)`;

    match = action.match(/^Added new class level: "(.*)" \(via video upload\)\.$/);
    if (match) return `Added new class level: "${match[1]}" (via video upload)`;

    match = action.match(/^Added new event: "(.*)" \(via video upload\)\.$/);
    if (match) return `Added new event: "${match[1]}" (via video upload)`;

    match = action.match(/^Added new move: "(.*)" \(via video upload\)\.$/);
    if (match) return `Added new move: "${match[1]}" (via video upload)`;

    // Login/logout
    match = action.match(/^User logged out\.$/);
    if (match) return 'User logged out';

    match = action.match(/^User '(.*)' logged in\.$/);
    if (match) return t('auditLog.loggedIn', { userName: match[1] });

    match = action.match(/^User '(.*)' logged out\.$/);
    if (match) return t('auditLog.loggedOut', { userName: match[1] });

    // User registration
    match = action.match(/^New user registration: (.*) \((.*)\)$/);
    if (match) return `New user registration: ${match[1]} (${match[2]})`;

    match = action.match(/^New user '(.*)' registered and is pending approval\.$/);
    if (match) return t('auditLog.newUser', { userName: match[1] });

    // Bulk user deletion
    match = action.match(/^Deleted (\d+) rejected user\(s\): (.*)$/);
    if (match) return `Deleted ${match[1]} rejected user(s): ${match[2]}`;

    return action; // Fallback to original string if no match
  }

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 bg-slate-800 rounded-lg shadow-2xl">
      <h2 className="text-3xl font-bold mb-6 text-indigo-400">{t('admin.nav.auditLog')}</h2>

      <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
        {logs.length > 0 ? (
          logs.map(log => (
            <div key={log.id} className="bg-slate-700/50 p-4 rounded-md">
              <p className="font-medium text-slate-200">{translateAction(log.action)}</p>
              <div className="flex justify-between items-center mt-1 text-xs text-slate-400">
                <span>{t('auditLog.byUser', { user: log.userName })}</span>
                <span>{new Date(log.timestamp).toLocaleString(language)}</span>
              </div>
            </div>
          ))
        ) : (
          <p className="text-center text-slate-500 py-10">{t('auditLog.noEntries')}</p>
        )}
      </div>
    </div>
  );
};

export default AuditLogView;

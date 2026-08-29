import React, { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { X, Upload, AlertCircle, CheckCircle2, Plus } from 'lucide-react';
import { emailsApi } from '../api/emails.api';
import { sendersApi } from '../api/senders.api';
import { parseCSVEmails, isValidEmail } from '../utils/format';
import type { Sender, ScheduleEmailResponse } from '../types';
import toast from 'react-hot-toast';
import { AddSenderModal } from './AddSenderModal';

interface Props {
  onClose: () => void;
  onScheduled: (result: ScheduleEmailResponse) => void;
}

interface FormData {
  subject: string;
  body: string;
  startTime: string;
  delayMs: number;
  hourlyLimit: number;
  senderId: string;
}

export const ComposeModal: React.FC<Props> = ({ onClose, onScheduled }) => {
  const [senders, setSenders] = useState<Sender[]>([]);
  const [recipients, setRecipients] = useState<string[]>([]);
  const [invalidCount, setInvalidCount] = useState(0);
  const [showAddSender, setShowAddSender] = useState(false);
  const [csvFileName, setCsvFileName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    defaultValues: {
      delayMs: 2000,
      hourlyLimit: 200,
    },
  });

  useEffect(() => {
    sendersApi.list().then(setSenders).catch(() => {});
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result as string;
      const parsed = parseCSVEmails(content);
      const valid = parsed.filter(isValidEmail);
      const invalid = parsed.length - valid.length;
      setRecipients(valid);
      setInvalidCount(invalid);
    };
    reader.readAsText(file);
  };

  const onSubmit = async (data: FormData) => {
    if (recipients.length === 0) {
      toast.error('Please upload a file with valid email addresses');
      return;
    }
    try {
      const result = await emailsApi.schedule({
        ...data,
        delayMs: Number(data.delayMs),
        hourlyLimit: Number(data.hourlyLimit),
        recipients,
      });
      toast.success(`Scheduled ${result.scheduled} email${result.scheduled !== 1 ? 's' : ''}!`);
      onScheduled(result);
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Failed to schedule emails';
      toast.error(msg);
    }
  };

  const minDateTime = new Date(Date.now() + 60000).toISOString().slice(0, 16);

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900">Compose Email Campaign</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-5">
            {/* Sender */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sender <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <select
                  {...register('senderId', { required: 'Sender is required' })}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="">Select a sender...</option>
                  {senders.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} &lt;{s.email}&gt;
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowAddSender(true)}
                  className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
                >
                  <Plus className="w-4 h-4" /> Add
                </button>
              </div>
              {errors.senderId && (
                <p className="text-red-500 text-xs mt-1">{errors.senderId.message}</p>
              )}
            </div>

            {/* Subject */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Subject <span className="text-red-500">*</span>
              </label>
              <input
                {...register('subject', { required: 'Subject is required' })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                placeholder="Your email subject"
              />
              {errors.subject && (
                <p className="text-red-500 text-xs mt-1">{errors.subject.message}</p>
              )}
            </div>

            {/* Body */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Body <span className="text-red-500">*</span>
              </label>
              <textarea
                {...register('body', { required: 'Body is required' })}
                rows={5}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                placeholder="Write your email body here..."
              />
              {errors.body && (
                <p className="text-red-500 text-xs mt-1">{errors.body.message}</p>
              )}
            </div>

            {/* CSV Upload */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Recipients (CSV or TXT) <span className="text-red-500">*</span>
              </label>
              <div
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-brand-500 transition-colors"
              >
                <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-600">
                  {csvFileName ? csvFileName : 'Click to upload CSV or TXT file'}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  Comma, newline, or semicolon separated emails
                </p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
              {recipients.length > 0 && (
                <div className="mt-2 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  <span className="text-sm text-green-700">
                    {recipients.length.toLocaleString()} email address
                    {recipients.length !== 1 ? 'es' : ''} detected
                  </span>
                  {invalidCount > 0 && (
                    <span className="text-sm text-red-600 flex items-center gap-1">
                      <AlertCircle className="w-4 h-4" />
                      {invalidCount} invalid skipped
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Scheduling options */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Start Time <span className="text-red-500">*</span>
                </label>
                <input
                  {...register('startTime', { required: 'Start time is required' })}
                  type="datetime-local"
                  min={minDateTime}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                {errors.startTime && (
                  <p className="text-red-500 text-xs mt-1">{errors.startTime.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Delay Between Emails (ms)
                </label>
                <input
                  {...register('delayMs', { required: true, min: 1, valueAsNumber: true })}
                  type="number"
                  min={1}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Hourly Limit
                </label>
                <input
                  {...register('hourlyLimit', { required: true, min: 1, valueAsNumber: true })}
                  type="number"
                  min={1}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || recipients.length === 0}
                className="flex-1 px-4 py-2.5 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isSubmitting
                  ? 'Scheduling...'
                  : `Schedule ${
                      recipients.length > 0
                        ? recipients.length.toLocaleString() + ' Emails'
                        : 'Emails'
                    }`}
              </button>
            </div>
          </form>
        </div>
      </div>

      {showAddSender && (
        <AddSenderModal
          onClose={() => setShowAddSender(false)}
          onCreated={(sender) => {
            setSenders((prev) => [...prev, sender]);
            setShowAddSender(false);
          }}
        />
      )}
    </>
  );
};

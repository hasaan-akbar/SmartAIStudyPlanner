import { useEffect } from 'react';
import ExamForm from './ExamForm';

/**
 * Modal wrapper around the single reusable ExamForm component (zero form duplication).
 */
export default function ExamFormModal({
  initialExam = null,
  subjects = [],
  existingExams = [],
  onClose,
  onSubmit,
}) {
  const isEditing = Boolean(initialExam);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (formValues) => {
    await onSubmit(formValues);
    onClose();
  };

  return (
    <div
      id="exam-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/40 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-xl bg-surface border border-border rounded-md p-6 flex flex-col gap-5 shadow-lg my-auto">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <h2 id="exam-modal-title" className="font-headline text-title-md text-primary-navy">
            {isEditing ? 'Edit Examination' : 'Add Examination'}
          </h2>
          <button
            id="close-exam-modal"
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded text-text-secondary hover:text-primary-navy hover:bg-surface-subtle cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <ExamForm
          mode={isEditing ? 'edit' : 'create'}
          initialExam={initialExam}
          subjects={subjects}
          existingExams={existingExams}
          onCancel={onClose}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}

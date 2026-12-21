import { useEffect, useState, type RefObject } from 'react';
import { ProgramWalkthrough, type ProgramStep } from './ProgramWalkthrough';
import { FIELD_HELP_EVENT } from '@/lib/record-highlight';

export const FIELD_HINTS: Record<string,string> = {
  'Project name': 'Give the project a short, recognisable name.', 'Task title': 'Say what needs doing in a few words.', 'What’s wrong?': 'Describe the defect in a few words.', 'Document title': 'Name the document so it is easy to find.', 'Client name': 'Enter the client’s name.', 'Trade or company name': 'Enter the trade or company name.', 'Event title': 'Name the meeting, inspection or delivery.', Title: 'Give this a short title.',
  Client: 'Choose who the project is for.', 'Site address': 'Enter where the work is happening.', 'Project type': 'Choose the kind of job.', 'Start date': 'Choose when work starts.', 'Target finish': 'Choose when you aim to finish.', Budget: 'Enter the project budget in Australian dollars.', 'Contract value': 'Enter the signed contract amount.', 'Project manager': 'Choose who runs this project.', 'Cover photo': 'Add a photo to recognise the project by.',
  Assignee: 'Choose who does this task.', 'Due date': 'Choose when this is due.', Priority: 'Choose how urgent this is.', Checklist: 'Break the task into steps to tick off.', Photo: 'Add a photo of the item.', Location: 'Say where it is: level and room.', 'Trade responsible': 'Choose who fixes it.', Severity: 'Choose how serious it is.',
  File: 'Choose, drop or photograph the file.', 'Document type': 'Choose the kind of document.', 'Revision label': 'Enter the revision printed on the document.', Amount: 'Enter the value in Australian dollars.', Description: 'Add any extra details the person needs.',
  'Title / name': 'Give this record a short, recognisable name.', 'Subject / title': 'Summarise the conversation.',
  Project: 'Choose the project this record belongs to.', Status: 'Choose its current stage.',
  'Assign user, trade or supervisor': 'Choose who is responsible for the work. Employee access is still a preview.',
  'Assigned party': 'Type a name or use + to choose an employee.', Date: 'Choose the due or scheduled date.',
  'Weight (%)': 'Set how much this task contributes to project progress.', 'Progress (%)': 'Enter how much of the work is complete.',
  Dependencies: 'List work that must finish first.', 'Responsible parties': 'Name anyone else responsible.', 'Notified parties': 'List who should be kept informed. This does not send notifications yet.',
  Email: 'Enter the contact email.', Phone: 'Enter the contact phone number.', 'Amount (AUD)': 'Enter the value in Australian dollars.',
  Notes: 'Add any extra details the team needs.', 'Message / communication details': 'Write the message or record what was discussed.',
  Category: 'Choose the document category.', 'Current revision': 'Enter the latest revision reference.', Tags: 'Add words that make this document easier to find.',
  'Share With Client': 'Turn on only for documents the client should see.', 'Client document category': 'Choose where the shared document appears in the client portal.',
  'Event type': 'Choose what is happening.', 'Start time': 'Set the booking start; matching people and times are checked for clashes.', 'End time': 'Optionally show when the booking ends.', 'Meeting link': 'Paste a secure HTTPS meeting address to enable Join.', 'Outdoor work': 'Turn on to attach a manual weather or site-condition note.', 'Weather / site-condition note': 'Record a planning consideration; this is not a live forecast.', 'Phone number for Call action': 'Add the number used by the Call button.', 'Trade type': 'Enter the trade specialty.', 'Insurance expiry': 'Choose the insurance expiry date.', 'Licence expiry': 'Choose the licence expiry date.', Induction: 'Record induction status.',
};
export const FIELD_DETAILS: Record<string, string> = {
  'Site address': 'Suggestions come from addresses already in your workspace.', Budget: 'Type a number, or tap a chip to add to it.', 'Due date': 'Tap a chip, or pick any day from the calendar.', 'Target finish': 'It must be on or after the start date.', Assignee: 'Search the list, or add someone new by name.', 'Trade responsible': 'Search the list, or add someone new by name.', Location: 'For example “Level 1 · Ensuite”.',
  'Title / name': 'Use a name that makes sense in a list, such as “Kitchen cabinetry change”.',
  'Subject / title': 'Include the topic and location so the conversation is easy to recognise later.',
  Project: 'Check the project before saving so the record appears with the right job.',
  Status: 'Keep this up to date as the work moves forward; choose from the available stages.',
  'Assign user, trade or supervisor': 'Select the person handling the next action. This demo does not send them an invitation or notification.',
  'Assigned party': 'The + picker lists available employees; typing lets you enter another name.',
  Date: 'Use the date the action is due or the event takes place, rather than today unless appropriate.',
  'Weight (%)': 'Higher-weight tasks contribute more to the project’s overall progress. Editing an existing task’s weight updates the session immediately.',
  'Progress (%)': 'Use 0 for not started and 100 for fully complete.',
  Dependencies: 'For example, painting may need plastering to be finished first.',
  'Responsible parties': 'Include supporting people as well as the main assigned person.',
  'Notified parties': 'These names are recorded for reference only; automatic notifications are not connected.',
  Email: 'Check the address spelling before saving the contact.',
  Phone: 'Include the area or country code where needed.',
  'Amount (AUD)': 'Enter a number without a dollar sign; the amount is recorded in AUD.',
  Notes: 'Include useful context, decisions or next actions. Do not enter passwords or payment credentials.',
  'Message / communication details': 'Saving records the discussion only; it does not send the message.',
  Category: 'Use a consistent category to keep related documents together.',
  'Current revision': 'Use the reference printed on the document, such as Rev B.',
  Tags: 'Use consistent keywords, such as the trade, location or document topic.',
  'Share With Client': 'Only explicitly shared documents appear in the client portal preview. Check the content before sharing.',
  'Client document category': 'This controls the section where the client sees the shared document.',
  'Event type': 'Choose the closest match, such as an inspection, delivery or trade booking.',
  'Start time': 'If the same assigned person has another booking on this date and time, Foresite shows a non-blocking clash warning.',
  'End time': 'The current clash check compares start times, so still review the full duration when bookings run back-to-back.',
  'Meeting link': 'Only HTTPS links become Join actions. Outlook and Google calendar syncing remain unconnected.',
  'Outdoor work': 'Use this for pours, roofing, deliveries or inspections affected by site conditions.',
  'Weather / site-condition note': 'Examples include wind limits for crane lifts or rain protection for fresh concrete. Check a live forecast separately.',
  'Phone number for Call action': 'Use a valid number with area or country code; the button opens the device dialler.',
  'Trade type': 'For example, electrical, plumbing or carpentry.',
  'Insurance expiry': 'Use the date on the current insurance certificate. Saving it does not verify coverage.',
  'Licence expiry': 'Use the date on the licence. Saving it does not verify licence validity.',
  Induction: 'Note whether induction is pending or complete and any relevant reference.',
  'Recipient email': 'This is the intended recipient for an email draft; personal inbox syncing is not connected.',
  'Recipient phone (international format)': 'Include the country code, for example +61 for Australia.',
  'Recipient / participants': 'List the people involved so the saved conversation has a clear audience.',
};

/** Runs the first-time form guide over the labelled fields; the "?" beside each label is drawn by the field itself. */
export function RecordWalkthrough({ formRef, kind, scanKey }: { formRef: RefObject<HTMLFormElement | null>; kind: string; scanKey: string }) {
  const [steps, setSteps] = useState<ProgramStep[]>([]);
  const [manualHelp, setManualHelp] = useState(false);
  useEffect(() => {
    const form = formRef.current; if (!form) return;
    const found: ProgramStep[] = [];
    for (const element of Array.from(form.querySelectorAll<HTMLElement>('[data-guide-field]'))) {
      const label = element.dataset['guideField'] ?? 'Details';
      const id = label.replace(/\s+/g,'-').toLowerCase();
      if (found.some(step => step.id === id)) continue;
      found.push({ id, target: element, title: label, text: FIELD_HINTS[label] ?? `Enter or choose the ${label.toLowerCase()}.` });
    }
    const save = form.querySelector<HTMLElement>('button[type="submit"]');
    if (save) found.push({ id:'save', target:save, title:'Save', text:'Save the record. Fields you leave empty can be filled in later.' });
    setSteps(found);
    // Opening a field's own help ends the guide, so the two never overlap.
    const stop = () => setManualHelp(true);
    form.addEventListener(FIELD_HELP_EVENT, stop);
    return () => form.removeEventListener(FIELD_HELP_EVENT, stop);
  }, [formRef, kind, scanKey]);
  return manualHelp ? null : <ProgramWalkthrough scope={`form:${kind}`} steps={steps} />;
}

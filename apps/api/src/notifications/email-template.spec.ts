import { escapeHtml, renderEmail } from './email-template';

describe('work tracker email template', () => {
  const mail = renderEmail({
    greeting: 'Dear Manager,',
    intro: "The assigned staff member has completed the review of the following student's task.",
    details: [
      ['Student name', 'Anjali'],
      ['Task', 'GST <script>alert(1)</script>'],
      ['Empty', null],
    ],
    sections: [
      { title: 'Review summary', text: 'Corrected invoice classification\nand tax calculation' },
      { title: 'Attachments', items: ['Original student submission: GSTR-1.xlsx (v2)'] },
      { title: 'Nothing', items: [] },
    ],
    action: { label: 'Review and approve', url: 'https://app.example/staff/approvals/1?a=1&b=2' },
  });

  it('escapes user content in the HTML', () => {
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain('GST &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(mail.html).toContain('https://app.example/staff/approvals/1?a=1&amp;b=2');
    expect(escapeHtml(`"'&<>`)).toBe('&quot;&#39;&amp;&lt;&gt;');
  });

  it('skips empty facts and sections, keeps line breaks', () => {
    expect(mail.html).not.toContain('Empty');
    expect(mail.html).not.toContain('Nothing');
    expect(mail.html).toContain('classification<br>and tax');
  });

  it('has a readable text version with the link', () => {
    expect(mail.text).toContain('Student name: Anjali');
    expect(mail.text).toContain('- Original student submission: GSTR-1.xlsx (v2)');
    expect(mail.text).toContain(
      'Review and approve: https://app.example/staff/approvals/1?a=1&b=2'
    );
    expect(mail.text).toContain('Acharya Work Management System');
  });
});

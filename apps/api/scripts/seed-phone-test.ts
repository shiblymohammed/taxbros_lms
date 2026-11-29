/**
 * Development-only mock data for trying the app on a real phone.
 *
 *   pnpm --filter api seed:phone-test            add the data (safe to run again)
 *   pnpm --filter api seed:phone-test -- --remove  take it all away again
 *
 * Adds, on the CPAT course:
 *   - a short quiz after every lesson (3 questions, pass 2 of 3)
 *   - a test at the end of modules 2 and 3 (module 1 already has "GST Basics Check")
 * Prepares two test students:
 *   - student02@taxbros.test starts from zero (watch lesson 1.1, then its quiz)
 *   - student03@taxbros.test has lesson 1.1 already watched, so its quiz is open straight away
 * Turns on self attendance for this Wi-Fi: network "192.168.1." and staff check-in open all day.
 *
 * --remove deletes the quizzes made here (with any attempts on them), clears student02 and
 * student03's lesson progress and quiz attempts, and puts the attendance settings back.
 * Refuses to run when NODE_ENV=production.
 */
import { PrismaClient } from '@prisma/client';

const MARK = 'phone-test-data';
const COURSE_TITLE = 'CPAT';
const TESTERS = ['student02@taxbros.test', 'student03@taxbros.test'];
const NETWORK = '192.168.1.';

type Q = { text: string; options: [string, string, string, string]; correct: 0 | 1 | 2 | 3 };

// Lesson quizzes, in lesson order (module 1 lesson 1, module 1 lesson 2, ...)
const LESSON_QUIZZES: Q[][] = [
  [
    {
      text: 'When did GST come into force in India?',
      options: ['1 April 2016', '1 July 2017', '1 January 2018', '1 July 2019'],
      correct: 1,
    },
    {
      text: 'GST replaced mainly which kind of taxes?',
      options: [
        'Income tax',
        'Indirect taxes such as VAT, excise and service tax',
        'Customs duty only',
        'Stamp duty',
      ],
      correct: 1,
    },
    {
      text: 'GST is a tax on:',
      options: ['Income', 'Wealth', 'The supply of goods and services', 'Owning property'],
      correct: 2,
    },
  ],
  [
    {
      text: 'How many characters does a GSTIN have?',
      options: ['10', '12', '15', '16'],
      correct: 2,
    },
    {
      text: 'Registration threshold for suppliers of goods in most states:',
      options: ['₹10 lakh', '₹20 lakh', '₹40 lakh', '₹1 crore'],
      correct: 2,
    },
    {
      text: 'Registration threshold for service providers in most states:',
      options: ['₹20 lakh', '₹40 lakh', '₹50 lakh', '₹75 lakh'],
      correct: 0,
    },
  ],
  [
    {
      text: 'How many heads of income are there under the Income-tax Act?',
      options: ['3', '4', '5', '6'],
      correct: 2,
    },
    {
      text: 'Rent from a house you own is taxed under:',
      options: ['Salaries', 'Income from house property', 'Capital gains', 'Other sources'],
      correct: 1,
    },
    {
      text: 'Profit from selling shares is taxed under:',
      options: ['Capital gains', 'Salaries', 'Business income', 'House property'],
      correct: 0,
    },
  ],
  [
    {
      text: 'The most you can deduct under section 80C is:',
      options: ['₹50,000', '₹1 lakh', '₹1.5 lakh', '₹2 lakh'],
      correct: 2,
    },
    {
      text: 'Health insurance premium is deducted under section:',
      options: ['80C', '80D', '80G', '24(b)'],
      correct: 1,
    },
    {
      text: 'Taxable income is:',
      options: [
        'Gross total income minus deductions',
        'Salary only',
        'Income plus deductions',
        'Tax paid',
      ],
      correct: 0,
    },
  ],
  [
    {
      text: 'Minimum number of members of a private company:',
      options: ['1', '2', '3', '7'],
      correct: 1,
    },
    {
      text: 'A One Person Company has how many members?',
      options: ['1', '2', '5', '7'],
      correct: 0,
    },
    {
      text: 'Minimum number of members of a public company:',
      options: ['2', '3', '5', '7'],
      correct: 3,
    },
  ],
  [
    {
      text: 'Which MCA form is used to incorporate a company?',
      options: ['GSTR-1', 'SPICe+', 'ITR-1', 'DIR-3 KYC'],
      correct: 1,
    },
    {
      text: 'The certificate of incorporation gives the company its:',
      options: ['GSTIN', 'CIN', 'DIN', 'TAN'],
      correct: 1,
    },
    {
      text: 'Who must have a DIN?',
      options: ['Shareholders', 'Auditors', 'Directors', 'Customers'],
      correct: 2,
    },
  ],
];

// Module tests for modules 2 and 3 (module 1 already has one)
const MODULE_TESTS: Record<number, { title: string; questions: Q[] }> = {
  1: {
    title: 'Income Tax Basics test',
    questions: [
      {
        text: 'Salary is taxed under which head?',
        options: ['Salaries', 'Other sources', 'Capital gains', 'House property'],
        correct: 0,
      },
      {
        text: 'Interest on a savings account is taxed under:',
        options: ['Salaries', 'Income from other sources', 'Capital gains', 'House property'],
        correct: 1,
      },
      {
        text: 'Section 80C covers, for example:',
        options: [
          'PPF and life insurance premiums',
          'Health insurance',
          'Donations',
          'Home loan interest',
        ],
        correct: 0,
      },
      {
        text: 'Which return do most salaried people file?',
        options: ['ITR-1', 'GSTR-1', 'ITR-7', 'GSTR-9'],
        correct: 0,
      },
    ],
  },
  2: {
    title: 'Company Incorporation test',
    questions: [
      {
        text: 'Company law in India is mainly the:',
        options: [
          'Companies Act, 2013',
          'Income-tax Act, 1961',
          'CGST Act, 2017',
          'Contract Act, 1872',
        ],
        correct: 0,
      },
      {
        text: 'Companies are registered with the:',
        options: ['Registrar of Companies', 'GST Council', 'RBI', 'SEBI only'],
        correct: 0,
      },
      {
        text: 'A private company name usually ends with:',
        options: ['Limited', 'Private Limited', 'LLP', 'Co-op'],
        correct: 1,
      },
      {
        text: 'SPICe+ is filed on the portal of:',
        options: ['MCA', 'GST', 'Income tax', 'EPFO'],
        correct: 0,
      },
    ],
  },
};

const toQuestions = (qs: Q[]) =>
  qs.map((q, i) => {
    const options = q.options.map((text, oi) => ({ id: `opt-${oi + 1}`, text }));
    return {
      questionText: q.text,
      options,
      correctAnswer: options[q.correct].id,
      marks: 1,
      displayOrder: i,
    };
  });

async function remove(prisma: PrismaClient) {
  const quizzes = await prisma.quiz.deleteMany({ where: { createdBy: MARK } });
  const students = await prisma.student.findMany({
    where: { user: { email: { in: TESTERS } } },
    select: { id: true },
  });
  const ids = students.map((s) => s.id);
  const progress = await prisma.lessonProgress.deleteMany({ where: { studentId: { in: ids } } });
  const attempts = await prisma.quizAttempt.deleteMany({ where: { studentId: { in: ids } } });
  await setSetting(prisma, 'attendanceNetworks', '');
  await setSetting(prisma, 'staffCheckInWindow', '07:00-12:00');
  console.log(
    `Removed ${quizzes.count} quizzes, ${progress.count} lesson progress rows and ${attempts.count} quiz attempts; attendance settings reset.`
  );
}

async function setSetting(prisma: PrismaClient, key: string, value: string) {
  await prisma.instituteSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

async function add(prisma: PrismaClient) {
  const course = await prisma.course.findFirst({
    where: { title: COURSE_TITLE },
    include: {
      modules: {
        orderBy: { displayOrder: 'asc' },
        include: { lessons: { orderBy: { displayOrder: 'asc' } } },
      },
    },
  });
  if (!course) throw new Error(`Course "${COURSE_TITLE}" not found. Run the main seed first.`);

  // Start clean so running it twice doesn't double the quizzes
  await prisma.quiz.deleteMany({ where: { createdBy: MARK } });

  const lessons = course.modules.flatMap((m) => m.lessons);
  let made = 0;
  for (const [i, lesson] of lessons.entries()) {
    const questions = LESSON_QUIZZES[i];
    if (!questions) break;
    await prisma.quiz.create({
      data: {
        title: `Quick check: ${lesson.title}`,
        attachmentType: 'LESSON',
        lessonId: lesson.id,
        passMark: 2,
        totalMarks: questions.length,
        status: 'PUBLISHED',
        createdBy: MARK,
        questions: { create: toQuestions(questions) },
      },
    });
    made++;
  }
  for (const [index, test] of Object.entries(MODULE_TESTS)) {
    const module = course.modules[Number(index)];
    if (!module) continue;
    await prisma.quiz.create({
      data: {
        title: test.title,
        attachmentType: 'MODULE',
        moduleId: module.id,
        passMark: 3,
        totalMarks: test.questions.length,
        status: 'PUBLISHED',
        createdBy: MARK,
        questions: { create: toQuestions(test.questions) },
      },
    });
    made++;
  }

  // Testers start fresh; student03 has the first video already watched
  const students = await prisma.student.findMany({
    where: { user: { email: { in: TESTERS } } },
    select: { id: true, user: { select: { email: true } } },
  });
  await prisma.lessonProgress.deleteMany({
    where: { studentId: { in: students.map((s) => s.id) } },
  });
  await prisma.quizAttempt.deleteMany({ where: { studentId: { in: students.map((s) => s.id) } } });
  const first = lessons[0];
  const ready = students.find((s) => s.user.email === 'student03@taxbros.test');
  if (ready && first) {
    const seconds = first.duration ?? 600;
    await prisma.lessonProgress.create({
      data: {
        studentId: ready.id,
        lessonId: first.id,
        status: 'COMPLETED',
        lastPosition: seconds,
        watchedDuration: seconds,
        completedAt: new Date(),
      },
    });
  }

  // Self attendance works on this Wi-Fi, at any time of day
  await setSetting(prisma, 'attendanceNetworks', NETWORK);
  await setSetting(prisma, 'staffCheckInWindow', '00:00-23:59');

  console.log(
    `Added ${made} quizzes to "${course.title}", prepared ${students.length} test students, turned on self attendance for ${NETWORK}x.`
  );
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('seed-phone-test is for development only (NODE_ENV=production)');
  }
  const prisma = new PrismaClient();
  try {
    if (process.argv.includes('--remove')) await remove(prisma);
    else await add(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

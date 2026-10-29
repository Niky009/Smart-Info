// Sample College Circulars with Smart Guidance
const sampleCirculars = [
  {
    id: "mysy-2026",
    title: "GTU State Scholarship Circular 2026 (MYSY Scheme)",
    category: "Scholarship",
    circularNo: "GTU/SCH/2026/410",
    publishDate: "01 Oct 2026",
    issuer: "Gujarat Technological University (Student Welfare Dept)",
    deadlineDate: "15 October 2026",
    daysRemaining: 9,
    summary: "Annual Mukhyamantri Yuva Swavalamban Yojana (MYSY) scholarship notification for polytechnic diploma students covering tuition assistance and book grants.",
    keyAction: "Complete online renewal registration on the MYSY portal and submit physical verification documents to Student Section counter #4 before 3:00 PM.",
    whyRelevant: [
      "Applicable for Diploma Semester 5 & 6 Computer Engineering students.",
      "Matches your annual family income criteria under SEBC / EWS / Open categories.",
      "Awards tuition waiver up to ₹25,000 / year + ₹12,000 book & equipment grant."
    ],
    whatChanged: [
      {
        title: "Application Deadline Extended",
        oldVal: "10 October 2026 (5:00 PM)",
        newVal: "15 October 2026 (11:59 PM)",
        note: "5 additional days granted for online submission."
      },
      {
        title: "Required Document Added",
        oldVal: "Not specified initially",
        newVal: "Mamlatdar / TDO Income Certificate FY 2025-26",
        note: "Must be issued after 1st April 2026 with valid stamp."
      },
      {
        title: "Affidavit Requirement Waived",
        oldVal: "₹50 Notarized stamp paper affidavit",
        newVal: "Self-declaration on plain A4 paper accepted",
        note: "Notary stamp is no longer mandatory, saving processing time."
      }
    ],
    actionSteps: [
      "Visit mysy.guj.nic.in and login using your GTU enrollment credentials.",
      "Upload fresh Income Certificate and certified Semester 4 grade sheet.",
      "Download and print the submission confirmation acknowledgment slip.",
      "Submit the signed physical docket to Student Section Room 104."
    ]
  },
  {
    id: "internship-2026",
    title: "Summer Internship Mandatory Registration & NOC Guidelines",
    category: "Internship",
    circularNo: "CE-INT-2026-08",
    publishDate: "28 Sep 2026",
    issuer: "Training & Placement Cell",
    deadlineDate: "08 October 2026",
    daysRemaining: 2,
    summary: "Guidelines for 4-to-6-week industry internship credit requirements and departmental mentor endorsement.",
    keyAction: "Upload company offer acceptance letter to the portal and obtain No Objection Certificate (NOC) from department mentor.",
    whyRelevant: [
      "Mandatory for all regular Semester 5 Diploma Computer Engineering students.",
      "Carries 4 direct academic credits towards final semester evaluation.",
      "Requires minimum 4 weeks of verified industrial training."
    ],
    whatChanged: [
      {
        title: "NOC Verification Venue",
        oldVal: "Central Administrative Block",
        newVal: "Department Lab 3 (2:00 PM - 4:30 PM)",
        note: "Mentors are now available directly in department labs."
      },
      {
        title: "Format Acceptance",
        oldVal: "Physical letter only",
        newVal: "Digitally signed offer letter PDF accepted",
        note: "HR digital signature via email is approved."
      }
    ],
    actionSteps: [
      "Download Form CE-NOC-101 from department notice board.",
      "Attach verified offer letter with company CIN and mentor details.",
      "Collect endorsed NOC from mentor in Lab 3."
    ]
  },
  {
    id: "winter-exam-2026",
    title: "Winter 2026 Mid-Semester Exam Schedule & Hall Tickets",
    category: "Examination",
    circularNo: "GTU/EXAM/W26/891",
    publishDate: "25 Sep 2026",
    issuer: "Office of Controller of Examinations",
    deadlineDate: "20 October 2026",
    daysRemaining: 14,
    summary: "Mid-semester theory examination timetable and hall ticket collection instructions for Diploma 5th semester.",
    keyAction: "Verify registered exam subject codes and collect stamped hall ticket from Department Office between 14-16 October.",
    whyRelevant: [
      "Directly schedules exams for Diploma CE Semester 5 theory papers.",
      "Covers core subjects: Software Engineering, Java, Computer Networks.",
      "Mandatory 75% attendance threshold verified prior to hall ticket issuance."
    ],
    whatChanged: [
      {
        title: "Exam Timing Adjustment",
        oldVal: "Morning slot 09:30 AM",
        newVal: "Morning slot 10:30 AM to 1:00 PM",
        note: "Reporting time shifted by 1 hour to ease morning commute."
      }
    ],
    actionSteps: [
      "Verify course codes (4350701 - 4350704) on student portal.",
      "Clear any pending library books or laboratory dues.",
      "Collect hall ticket from Department counter upon showing college ID."
    ]
  }
];

/** Recorded response shapes; dates are deliberately in the future for deterministic tests. */
export const codeforcesFixture = { status: 'OK', result: [
  { id: 2101, name: 'Codeforces Round 999 (Div. 1 + Div. 2)', phase: 'BEFORE', type: 'CF', startTimeSeconds: 1893456000, durationSeconds: 7200 },
  { id: 2102, name: 'Educational Codeforces Round 200 (Rated for Div. 2)', phase: 'BEFORE', type: 'CF', startTimeSeconds: 1893542400, durationSeconds: 7200 },
  { id: 2103, name: 'Mystery Invitational', phase: 'BEFORE', type: 'CF', startTimeSeconds: 1893628800, durationSeconds: 7200 },
] };
export const codechefFixture = { status: 'success', future_contests: [
  { contest_id: '79999', contest_code: 'START300', contest_name: 'Starters 300 (Rated for All)', contest_start_date_iso: '2030-01-01T20:00:00+05:30', contest_end_date_iso: '2030-01-01T22:00:00+05:30', contest_duration: '120' },
  { contest_id: '80000', contest_code: 'OTHER1', contest_name: 'Unknown Contest', contest_start_date_iso: '2030-01-02T20:00:00+05:30', contest_end_date_iso: '2030-01-02T22:00:00+05:30', contest_duration: '120' },
] };

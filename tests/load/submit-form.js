import http from 'k6/http'
import { check, sleep } from 'k6'

export const options = {
  stages: [
    { duration: '30s', target: 50 }, // Ramp up to 50 users
    { duration: '1m', target: 500 }, // Spike to 500 concurrent users
    { duration: '30s', target: 0 }, // Cool down
  ],
  thresholds: {
    http_req_duration: ['p(95)<150'], // 95% of requests must complete below 150ms
    http_req_failed: ['rate<0.01'], // Error rate must be under 1%
  },
}

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000'
const FORM_ID = __ENV.FORM_ID || 'test-form'

export default function submitForm() {
  // Support both the plan's /api/f/[formId]/submit and tally's /api/forms/[formId]/submit
  const endpoint = __ENV.SUBMIT_URL || `${BASE_URL}/api/forms/${FORM_ID}/submit`

  const payload = JSON.stringify({
    answers: {
      feedback: 'Load test submission',
      rating: 5,
      timestamp: new Date().toISOString(),
    },
  })

  const headers = {
    'Content-Type': 'application/json',
  }

  const response = http.post(endpoint, payload, { headers })

  check(response, {
    'status is 200 or 201': (res) => res.status === 200 || res.status === 201,
  })

  sleep(0.1)
}

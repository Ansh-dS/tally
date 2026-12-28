module.exports = {
  ci: {
    collect: {
      url: [process.env.LIGHTHOUSE_URL || 'http://localhost:3000/signup'],
      numberOfRuns: 1,
      settings: {
        chromeFlags:
          '--headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage --window-size=1920,1080',
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.8 }],
        'first-contentful-paint': ['error', { maxNumericValue: 1500 }],
      },
    },
  },
}

const API_BASE = 'http://localhost:3000/api';

async function simpleTest() {
  try {
    console.log('Testing with Hebrew content query...');
    
    const response = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: "שעות פעילות",  // Hebrew for "opening hours"
        userId: "test-user"
      })
    });

    console.log('Response status:', response.status);
    const text = await response.text();
    console.log('Raw response:', text);
    
    if (response.ok) {
      const data = JSON.parse(text);
      console.log('Parsed data:', data);
    }

  } catch (error) {
    console.error('Error:', error);
  }
}

simpleTest();

// Test login to get auth token
async function testLogin() {
  try {
    const response = await fetch('http://localhost:8082/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: 'test@teacher.com',
        password: 'test-password'
      })
    });

    const result = await response.json();
    
    if (response.ok && result.token) {
      console.log('Token:', result.token);
      console.log('User:', result.user);
      
      // Store the token for testing
      localStorage.setItem('kpt_token', result.token);
      console.log('Token stored in localStorage');
    } else {
      console.error('Login failed:', result.error);
    }
  } catch (error) {
    console.error('Login error:', error);
  }
}

// Run the test
testLogin();

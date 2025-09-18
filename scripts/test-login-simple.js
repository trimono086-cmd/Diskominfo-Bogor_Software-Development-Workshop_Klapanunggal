const fetch = require('node-fetch');

async function testLogin() {
  try {
    console.log("🧪 Testing login API...");
    
    const response = await fetch('http://localhost:3002/api/admin/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'admin',
        password: 'admin123'
      })
    });
    
    const data = await response.json();
    
    console.log("Response status:", response.status);
    console.log("Response data:", data);
    
    if (response.ok) {
      console.log("✅ Login test successful!");
    } else {
      console.log("❌ Login test failed!");
    }
    
  } catch (error) {
    console.error("❌ Test error:", error.message);
  }
}

testLogin();

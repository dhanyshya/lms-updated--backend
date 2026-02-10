const axios = require('axios');

async function testAnalytics() {
    try {
        console.log("Testing Revenue Analytics API...");
        const response = await axios.get('http://localhost:5000/payments/analytics', {
            params: {
                month: 'All',
                year: '2025'
            }
        });

        console.log("Status:", response.status);
        console.log("Data:", JSON.stringify(response.data, null, 2));

        if (response.data.metrics && response.data.monthlyData && response.data.recentSales) {
            console.log("\n✅ Success: API returned all expected sections.");
        } else {
            console.log("\n❌ Error: API response missing expected sections.");
        }
    } catch (error) {
        console.error("❌ Error testing API:", error.message);
        if (error.response) {
            console.error("Response Data:", error.response.data);
        }
    }
}

testAnalytics();

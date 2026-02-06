import requests
import sys
from datetime import datetime, timedelta
import json

class TempoAPITester:
    def __init__(self, base_url="https://bottle-metrics-hub.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        self.ambassador_id = None
        self.bottle_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        
        # Set default headers
        test_headers = {'Content-Type': 'application/json'}
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json()
                except:
                    return success, response.text
            else:
                self.failed_tests.append({
                    "test": name,
                    "expected": expected_status,
                    "actual": response.status_code,
                    "response": response.text[:200] if response.text else "No response"
                })
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}")
                return False, {}

        except Exception as e:
            self.failed_tests.append({
                "test": name,
                "error": str(e)
            })
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_auth(self):
        """Test authentication endpoints"""
        print("\n" + "="*50)
        print("🔐 TESTING AUTHENTICATION")
        print("="*50)
        
        # Test login
        success, response = self.run_test(
            "Login",
            "POST",
            "api/auth/login",
            200,
            data={"username": "admin", "password": "admin123"}
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            print(f"✅ Token acquired: {self.token[:20]}...")
            
            # Test get me
            success, _ = self.run_test(
                "Get Current User",
                "GET", 
                "api/auth/me",
                200
            )
            return True
        else:
            print("❌ Authentication failed - stopping all tests")
            return False

    def test_ambassadors(self):
        """Test ambassador management endpoints"""
        print("\n" + "="*50)
        print("👥 TESTING AMBASSADOR ENDPOINTS")
        print("="*50)
        
        # Get all ambassadors
        success, response = self.run_test(
            "Get All Ambassadors",
            "GET",
            "api/ambassadors",
            200
        )
        
        if success and response:
            print(f"✅ Found {len(response)} ambassadors")
            self.ambassador_id = response[0]['ambassador_id'] if response else None
        
        # Test get specific ambassador
        if self.ambassador_id:
            success, _ = self.run_test(
                "Get Specific Ambassador",
                "GET",
                f"api/ambassadors/{self.ambassador_id}",
                200
            )
        
        # Test create ambassador
        success, response = self.run_test(
            "Create Ambassador",
            "POST",
            "api/ambassadors",
            200,
            data={
                "name": "Test Ambassador",
                "role": "Promoter",
                "target_bottles_weekly": 50,
                "target_value_weekly": 45000
            }
        )
        
        created_ambassador_id = None
        if success and 'ambassador_id' in response:
            created_ambassador_id = response['ambassador_id']
            
            # Test update ambassador
            self.run_test(
                "Update Ambassador",
                "PUT",
                f"api/ambassadors/{created_ambassador_id}",
                200,
                data={"name": "Updated Test Ambassador"}
            )
            
            # Test delete ambassador
            self.run_test(
                "Delete Ambassador", 
                "DELETE",
                f"api/ambassadors/{created_ambassador_id}",
                200
            )

    def test_bottles(self):
        """Test bottle management endpoints"""
        print("\n" + "="*50)
        print("🍾 TESTING BOTTLE ENDPOINTS")
        print("="*50)
        
        # Get all bottles
        success, response = self.run_test(
            "Get All Bottles",
            "GET",
            "api/bottles",
            200
        )
        
        if success and response:
            print(f"✅ Found {len(response)} bottles")
            self.bottle_id = response[0]['bottle_id'] if response else None
        
        # Test create bottle
        success, response = self.run_test(
            "Create Bottle",
            "POST",
            "api/bottles",
            200,
            data={
                "bottle_name": "Test Champagne",
                "category": "Champagne",
                "default_price_zar": 1500.0
            }
        )
        
        created_bottle_id = None
        if success and 'bottle_id' in response:
            created_bottle_id = response['bottle_id']
            
            # Test update bottle
            self.run_test(
                "Update Bottle",
                "PUT",
                f"api/bottles/{created_bottle_id}",
                200,
                data={"bottle_name": "Updated Test Champagne"}
            )
            
            # Test delete bottle
            self.run_test(
                "Delete Bottle",
                "DELETE", 
                f"api/bottles/{created_bottle_id}",
                200
            )

    def test_sales_entries(self):
        """Test sales entries endpoints"""
        print("\n" + "="*50)
        print("💰 TESTING SALES ENTRIES ENDPOINTS")
        print("="*50)
        
        if not self.ambassador_id or not self.bottle_id:
            print("⚠️  Skipping sales entries tests - missing ambassador or bottle ID")
            return
        
        # Get current monday
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime('%Y-%m-%d')
        
        # Test create sales entry
        success, response = self.run_test(
            "Create Sales Entry",
            "POST",
            "api/sales-entries",
            200,
            data={
                "week_start_date": week_start,
                "ambassador_id": self.ambassador_id,
                "bottle_id": self.bottle_id,
                "bottle_name": "Test Bottle",
                "quantity": 2,
                "unit_price_zar": 1500.0,
                "notes": "Test entry"
            }
        )
        
        created_entry_id = None
        if success and 'entry_id' in response:
            created_entry_id = response['entry_id']
        
        # Test bulk create
        self.run_test(
            "Create Bulk Sales Entries",
            "POST",
            "api/sales-entries/bulk",
            200,
            data={
                "entries": [
                    {
                        "week_start_date": week_start,
                        "ambassador_id": self.ambassador_id,
                        "bottle_name": "Bulk Test 1",
                        "quantity": 1,
                        "unit_price_zar": 1000.0
                    },
                    {
                        "week_start_date": week_start,
                        "ambassador_id": self.ambassador_id,
                        "bottle_name": "Bulk Test 2",
                        "quantity": 2,
                        "unit_price_zar": 1200.0
                    }
                ]
            }
        )
        
        # Test get sales entries
        self.run_test(
            "Get Sales Entries",
            "GET",
            "api/sales-entries",
            200
        )
        
        # Test get sales entries by week
        self.run_test(
            "Get Sales Entries by Week",
            "GET",
            f"api/sales-entries?week_start_date={week_start}",
            200
        )
        
        # Test delete entry
        if created_entry_id:
            self.run_test(
                "Delete Sales Entry",
                "DELETE",
                f"api/sales-entries/{created_entry_id}",
                200
            )

    def test_analytics(self):
        """Test analytics endpoints"""
        print("\n" + "="*50)
        print("📊 TESTING ANALYTICS ENDPOINTS")
        print("="*50)
        
        # Get current monday
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime('%Y-%m-%d')
        
        # Test overview analytics
        success, response = self.run_test(
            "Get Overview Analytics",
            "GET",
            f"api/analytics/overview?week_start_date={week_start}",
            200
        )
        
        if success:
            print(f"✅ Overview data: Value={response.get('total_value', 0)}, Bottles={response.get('total_bottles', 0)}")
        
        # Test leaderboard
        success, response = self.run_test(
            "Get Leaderboard (by Value)",
            "GET",
            f"api/analytics/leaderboard?week_start_date={week_start}&rank_by=value",
            200
        )
        
        if success:
            print(f"✅ Leaderboard has {len(response)} entries")
        
        # Test leaderboard by bottles
        self.run_test(
            "Get Leaderboard (by Bottles)",
            "GET",
            f"api/analytics/leaderboard?week_start_date={week_start}&rank_by=bottles",
            200
        )
        
        # Test trends
        success, response = self.run_test(
            "Get Trends",
            "GET",
            "api/analytics/trends?weeks=6",
            200
        )
        
        if success:
            print(f"✅ Trends data has {len(response)} weeks")
        
        # Test ambassador profile
        if self.ambassador_id:
            self.run_test(
                "Get Ambassador Profile",
                "GET",
                f"api/analytics/ambassador-profile/{self.ambassador_id}",
                200
            )
        
        # Test weekly comparison
        self.run_test(
            "Get Weekly Comparison",
            "GET",
            f"api/analytics/comparison?week_start_date={week_start}",
            200
        )

    def test_utility(self):
        """Test utility endpoints"""
        print("\n" + "="*50)
        print("🔧 TESTING UTILITY ENDPOINTS")
        print("="*50)
        
        success, response = self.run_test(
            "Get Available Weeks",
            "GET",
            "api/weeks",
            200
        )
        
        if success:
            print(f"✅ Found {len(response)} available weeks")

    def run_all_tests(self):
        """Run all tests"""
        print("\n🚀 Starting Tempo Ambassador API Tests")
        print(f"Testing against: {self.base_url}")
        
        # Test authentication first
        if not self.test_auth():
            return False
        
        # Run all test suites
        self.test_ambassadors()
        self.test_bottles()
        self.test_sales_entries()
        self.test_analytics()
        self.test_utility()
        
        # Print summary
        print("\n" + "="*50)
        print("📊 TEST SUMMARY")
        print("="*50)
        print(f"Total tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {len(self.failed_tests)}")
        print(f"Success rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for failure in self.failed_tests:
                error_msg = failure.get('error', f"Expected {failure.get('expected')}, got {failure.get('actual')}")
                print(f"  - {failure['test']}: {error_msg}")
        
        return len(self.failed_tests) == 0

def main():
    tester = TempoAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())
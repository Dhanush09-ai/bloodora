
from database import supabase

response = supabase.table("blood_banks").select("*").limit(5).execute()

print("Database query successful!")
print(response.data)

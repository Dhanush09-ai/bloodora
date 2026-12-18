
from agents.services.osm_service import find_nearby_facilities

latitude = 16.5505
longitude = 80.6498

try:
    facilities = find_nearby_facilities(
        latitude,
        longitude
    )

    print("\nNearby facilities:\n")

    if facilities:
        for facility in facilities:
            print("Name:", facility["name"])
            print("Type:", facility["type"])
            print("Latitude:", facility["latitude"])
            print("Longitude:", facility["longitude"])
            print("Address:", facility["address"])
            print("Phone:", facility["phone"])
            print("-" * 40)
    else:
        print("No facilities found in this search.")

except Exception as error:
    print("\nFacility search failed:")
    print(error)


import httpx

OVERPASS_URL = "https://ovp.dresel.systems/api-as/interpreter"


def find_nearby_facilities(latitude, longitude, radius=10000):

    query = f"""
    [out:json][timeout:25];

    (
        nwr(around:{radius},{latitude},{longitude})["amenity"="hospital"];
        nwr(around:{radius},{latitude},{longitude})["healthcare"="hospital"];
        nwr(around:{radius},{latitude},{longitude})["healthcare"="blood_bank"];
        nwr(around:{radius},{latitude},{longitude})["amenity"="blood_bank"];
    );

    out center tags;
    """

    try:
        response = httpx.post(
            OVERPASS_URL,
            data={"data": query},
            headers={"User-Agent": "LifeLinkAI/1.0"},
            timeout=45
        )

        print("Status:", response.status_code)
        print("Content type:", response.headers.get("content-type"))

        response.raise_for_status()

        content_type = response.headers.get("content-type", "")

        if "application/json" not in content_type:
            print("Unexpected server response:")
            print(response.text[:2000])

            raise RuntimeError(
                "Overpass did not return JSON data."
            )

        data = response.json()

        facilities = []
        seen_facilities = set()

        for element in data.get("elements", []):

            # Get facility tags
            tags = element.get("tags", {})

            # Get coordinates
            coordinates = element.get("center", element)

            lat = coordinates.get("lat")
            lon = coordinates.get("lon")

            if lat is None or lon is None:
                continue

            # Get facility name
            name = tags.get("name")

            # Skip unnamed facilities
            if not name:
                continue

            # Remove duplicate coordinates
            facility_key = (round(lat, 5), round(lon, 5))

            if facility_key in seen_facilities:
                continue

            seen_facilities.add(facility_key)

            # Identify facility type
            facility_type = (
                "Blood Bank"
                if (
                    tags.get("healthcare") == "blood_bank"
                    or tags.get("amenity") == "blood_bank"
                )
                else "Hospital"
            )

            # Create facility dictionary
            facility = {
                "name": name,
                "type": facility_type,
                "latitude": lat,
                "longitude": lon,
                "phone": tags.get("phone"),
                "address": (
                    tags.get("addr:full")
                    or tags.get("addr:street")
                ),
                "source": "OpenStreetMap"
            }

            facilities.append(facility)

        print("Total facilities found:", len(facilities))

        return facilities

    except httpx.HTTPStatusError as error:
        print("HTTP error:", error.response.status_code)
        print(error.response.text[:1000])
        raise

    except httpx.RequestError as error:
        print("Network error:", error)
        raise

"""Jobs left out of the ranked lists and suggestions. People can still find them by searching."""

# Whole occupation groups, by the first two digits of the SOC code
GROUPS = {
    "33": "police, fire and security",
    "35": "food service",
    "37": "cleaning and grounds",
    "39": "personal service",
    "45": "farming, fishing and forestry",
    "47": "construction and mining",
    "49": "repair and installation",
    "51": "factory and production",
    "53": "driving and moving goods",
}

# Pilots, cabin crew and air traffic sit in group 53, and stay listed
KEEP = {"53-2011", "53-2012", "53-2021", "53-2022", "53-2031"}

# Single jobs from groups that otherwise stay listed
ALSO = {
    "11-9013",  # Farmers and ranchers
    "41-2011", "41-2012", "41-9091",  # Cashiers, gambling cashiers, street sales
    "43-5021", "43-5041", "43-5051", "43-5052", "43-5053", "43-5071", "43-5111", "43-9051",  # Delivery, mail and stock clerks
}


def is_listed(soc: str) -> bool:
    return soc in KEEP or not (soc[:2] in GROUPS or soc in ALSO)

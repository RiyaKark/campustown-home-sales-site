#!/usr/bin/env python3
"""Calculate assignment questions Q1–Q6 from the college-town sales CSV."""

import csv
import datetime as dt
import json
import statistics
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUTPUT = ROOT / "data" / "round1_summary.json"
PRICE_MIN = 10_000
PRICE_MAX = 5_000_000


def city_key(row):
    return (row["city"], row["state"])


def city_label(key):
    return f"{key[0]}, {key[1]}"


def usable_price(row):
    try:
        price = int(row["sale_price"])
    except (TypeError, ValueError):
        return None
    return price if PRICE_MIN <= price <= PRICE_MAX else None


def med(values):
    return statistics.median(values)


def money(value):
    return round(value)


def build(rows):
    # Q1: valid-price city medians.
    q1_groups = defaultdict(list)
    # Q2: unfiltered sale prices, per assignment.
    all_city_prices = defaultdict(list)
    valid_city_prices = defaultdict(list)
    campus_year_prices = defaultdict(lambda: defaultdict(list))
    campus_days = defaultdict(list)
    campus_tax = defaultdict(lambda: [0.0, 0, 0])
    address_groups = defaultdict(list)
    address_dedup_city_prices = defaultdict(list)
    seen_addresses = set()

    for row in rows:
        key = city_key(row)
        address_key = (row["address_street"], row["city"], row["state"], row["zipcode"])
        address_groups[address_key].append(row)
        first_at_address = address_key not in seen_addresses
        seen_addresses.add(address_key)
        try:
            raw_price = int(row["sale_price"])
        except (TypeError, ValueError):
            continue
        all_city_prices[key].append(raw_price)
        price = usable_price(row)
        if price is not None:
            valid_city_prices[key].append(price)
            q1_groups[key].append(price)
            if first_at_address:
                address_dedup_city_prices[key].append(price)

            date = row["sale_date"]
            if date:
                year = date[:4]
                if year in ("2024", "2025"):
                    campus_year_prices[row["university"]][year].append(price)

            tax_text = row["tax_annual_amount"]
            try:
                tax = float(tax_text) if tax_text else 0.0
            except ValueError:
                tax = 0.0
            if 0 < tax < price * 0.10:
                agg = campus_tax[row["university"]]
                agg[0] += tax
                agg[1] += price
                agg[2] += 1

        if row["list_date"] and row["contract_date"]:
            listed = dt.date.fromisoformat(row["list_date"])
            contracted = dt.date.fromisoformat(row["contract_date"])
            campus_days[row["university"]].append((contracted - listed).days)

    q1 = [
        {"city": key[0], "state": key[1], "label": city_label(key), "median": med(vals), "sales": len(vals)}
        for key, vals in q1_groups.items()
    ]
    q1.sort(key=lambda item: (-item["median"], item["label"]))

    repeated_address_groups = []
    for address_key, sales in address_groups.items():
        if len(sales) < 2:
            continue
        eligible_prices = [int(row["sale_price"]) for row in sales if usable_price(row) is not None]
        repeated_address_groups.append({
            "address": address_key[0], "city": address_key[1], "state": address_key[2],
            "sales": len(sales), "eligibleSales": len(eligible_prices),
            "minPrice": min(eligible_prices) if eligible_prices else None,
            "maxPrice": max(eligible_prices) if eligible_prices else None,
        })
    repeated_address_groups.sort(key=lambda item: (-item["sales"], item["city"], item["address"]))
    address_excess_eligible_sales = sum(item["eligibleSales"] for item in repeated_address_groups) - sum(
        len([row for row in sales[:1] if usable_price(row) is not None])
        for address_key, sales in address_groups.items() if len(sales) > 1
    )

    repeated_cities = {city_key(row) for address_key, sales in address_groups.items() if len(sales) > 1 for row in sales}
    address_median_effect = []
    for key in sorted(repeated_cities):
        correct = q1_groups[key]
        deduped = address_dedup_city_prices[key]
        address_median_effect.append({
            "city": key[0], "state": key[1], "label": city_label(key),
            "repeatedAddressGroups": sum(1 for address_key, sales in address_groups.items() if len(sales) > 1 and (address_key[1], address_key[2]) == key),
            "sales": len(correct), "dedupedSales": len(deduped),
            "median": med(correct), "dedupedMedian": med(deduped),
            "medianChange": med(deduped) - med(correct),
        })

    q2 = []
    for key, vals in all_city_prices.items():
        median = med(vals)
        mean = statistics.mean(vals)
        q2.append({
            "city": key[0], "state": key[1], "label": city_label(key),
            "mean": mean, "median": median, "gapPercent": (mean - median) / median * 100,
            "sales": len(vals),
        })
    q2.sort(key=lambda item: (-item["gapPercent"], item["label"]))

    def ranking(source):
        means = {key: statistics.mean(vals) for key, vals in source.items()}
        ordered = sorted(means, key=lambda key: (-means[key], city_label(key)))
        return {key: {"rank": i + 1, "mean": means[key]} for i, key in enumerate(ordered)}

    all_ranks = ranking(all_city_prices)
    valid_ranks = ranking(valid_city_prices)
    q3 = []
    for key in all_ranks:
        all_rank = all_ranks[key]["rank"]
        valid_rank = valid_ranks[key]["rank"]
        q3.append({
            "city": key[0], "state": key[1], "label": city_label(key),
            "allRank": all_rank, "validRank": valid_rank,
            "rankChange": valid_rank - all_rank,
            "allMean": all_ranks[key]["mean"], "validMean": valid_ranks[key]["mean"],
        })
    q3.sort(key=lambda item: (item["allRank"], item["label"]))
    movers = [item for item in q3 if item["rankChange"]]

    q4 = []
    for campus, by_year in campus_year_prices.items():
        if by_year["2024"] and by_year["2025"]:
            med24, med25 = med(by_year["2024"]), med(by_year["2025"])
            q4.append({
                "campus": campus, "median2024": med24, "median2025": med25,
                "changePercent": (med25 - med24) / med24 * 100,
                "sales2024": len(by_year["2024"]), "sales2025": len(by_year["2025"]),
            })
    q4.sort(key=lambda item: (-item["changePercent"], item["campus"]))

    q5 = [
        {"campus": campus, "medianDays": med(days), "sales": len(days)}
        for campus, days in campus_days.items()
    ]
    q5.sort(key=lambda item: (-item["medianDays"], item["campus"]))

    q6 = []
    for campus, (tax_sum, price_sum, sales) in campus_tax.items():
        q6.append({
            "campus": campus, "taxTotal": tax_sum, "saleTotal": price_sum,
            "taxPercent": tax_sum / price_sum * 100, "sales": sales,
        })
    q6.sort(key=lambda item: (-item["taxPercent"], item["campus"]))

    return {
        "meta": {"sourceRows": len(rows), "priceMin": PRICE_MIN, "priceMax": PRICE_MAX},
        "q1": q1,
        "q2": q2,
        "q3": q3,
        "q3Movers": movers,
        "q4": q4,
        "q5": q5,
        "q6": q6,
        "addressRepeats": repeated_address_groups,
        "addressRepeatSales": sum(item["sales"] for item in repeated_address_groups),
        "addressExcessSales": sum(item["sales"] - 1 for item in repeated_address_groups),
        "addressExcessEligibleSales": address_excess_eligible_sales,
        "addressMedianEffect": address_median_effect,
    }


def main():
    with SOURCE.open(newline="", encoding="utf-8") as source:
        rows = list(csv.DictReader(source))
    OUTPUT.write_text(json.dumps(build(rows), indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)} from {len(rows):,} source rows")


if __name__ == "__main__":
    main()

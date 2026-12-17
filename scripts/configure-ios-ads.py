#!/usr/bin/env python3
"""Prepare an ads QA archive only; refuses bad or implicit production settings."""
import argparse
import os
import plistlib
import re
from pathlib import Path

DEMO = "3940256099942544"

def configuration(env):
    mode = env.get("COLORLUNE_ADS_MODE", "")
    if mode == "test":
        return {
            "ColorluneAdsMode": "test",
            "GADApplicationIdentifier": f"ca-app-pub-{DEMO}~1458002511",
            "ColorluneAdsRewardedID": f"ca-app-pub-{DEMO}/1712485313",
            "ColorluneAdsGalleryID": f"ca-app-pub-{DEMO}/4411468910",
        }
    if mode != "live" or env.get("COLORLUNE_LIVE_ADS_APPROVED") != "1":
        raise ValueError("For a local QA archive choose test. Live requires explicit approval and real AdMob configuration.")
    values = {
        "GADApplicationIdentifier": env.get("COLORLUNE_ADMOB_APP_ID", ""),
        "ColorluneAdsRewardedID": env.get("COLORLUNE_ADMOB_REWARDED_ID", ""),
        "ColorluneAdsGalleryID": env.get("COLORLUNE_ADMOB_GALLERY_ID", ""),
    }
    publishers = []
    for key, value in values.items():
        sep = "~" if key == "GADApplicationIdentifier" else "/"
        match = re.fullmatch(r"ca-app-pub-([0-9]{16})"+sep+r"[0-9]{10}", value)
        if not match or match[1] == DEMO:
            raise ValueError("Missing or invalid production AdMob identifier: " + key)
        publishers.append(match[1])
    if len(set(publishers)) != 1 or values["ColorluneAdsRewardedID"] == values["ColorluneAdsGalleryID"]:
        raise ValueError("Ad units must be distinct and match the Colorlune publisher")
    return {"ColorluneAdsMode": mode, **values}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("plist",type=Path)
    args=parser.parse_args()
    try:
        config=configuration(os.environ)
    except ValueError as error:
        sys_exit=str(error)
        parser.error(sys_exit)
    plist=plistlib.loads(args.plist.read_bytes())
    assert plist["GADDelayAppMeasurementInit"] is True
    plist.update(config)
    args.plist.write_bytes(plistlib.dumps(plist,sort_keys=False))
    print("Configured Colorlune " + config["ColorluneAdsMode"] + " archive; no identifiers printed.")

if __name__=="__main__":
    main()

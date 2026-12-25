import base64
import json
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from django.conf import settings


class SMSVerificationError(Exception):
    """A sanitized SMS provider failure safe to show to an API client."""


def twilio_verify_request(resource, values):
    account_sid = getattr(settings, "TWILIO_ACCOUNT_SID", "")
    auth_token = getattr(settings, "TWILIO_AUTH_TOKEN", "")
    service_sid = getattr(settings, "TWILIO_VERIFY_SERVICE_SID", "")
    if not all((account_sid, auth_token, service_sid)):
        raise SMSVerificationError("Phone verification is not configured.")

    url = (
        "https://verify.twilio.com/v2/Services/"
        f"{service_sid}/{resource}"
    )
    credentials = base64.b64encode(f"{account_sid}:{auth_token}".encode()).decode()
    request = Request(
        url,
        data=urlencode(values).encode(),
        headers={
            "Authorization": f"Basic {credentials}",
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=10) as response:
            return json.loads(response.read().decode())
    except (HTTPError, URLError, TimeoutError, OSError, ValueError) as exc:
        raise SMSVerificationError("The SMS provider could not complete verification.") from exc


def start_phone_verification(phone):
    return twilio_verify_request("Verifications", {"To": phone, "Channel": "sms"})


def check_phone_verification(phone, code):
    return twilio_verify_request("VerificationCheck", {"To": phone, "Code": code})

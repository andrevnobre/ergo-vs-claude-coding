"""Prints a short-term Amazon Bedrock API key (bearer token) built from the caller's AWS credentials.

Same scheme as AWS's aws-bedrock-token-generator: a SigV4-presigned request for
bedrock:CallWithBearerToken, base64-encoded and prefixed with "bedrock-api-key-".
The token expires with the presigned URL (max 12h) or with the underlying session credentials.
"""
import base64
import os
import sys

import boto3
from botocore.auth import SigV4QueryAuth
from botocore.awsrequest import AWSRequest

region = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("AWS_REGION", "us-west-2")
expires = int(os.environ.get("TOKEN_TTL_SECONDS", "43200"))

credentials = boto3.Session().get_credentials().get_frozen_credentials()
request = AWSRequest(
    method="POST",
    url="https://bedrock.amazonaws.com/",
    headers={"host": "bedrock.amazonaws.com"},
    params={"Action": "CallWithBearerToken"},
)
SigV4QueryAuth(credentials, "bedrock", region, expires=expires).add_auth(request)
presigned = request.url.replace("https://", "") + "&Version=1"
print("bedrock-api-key-" + base64.b64encode(presigned.encode()).decode())

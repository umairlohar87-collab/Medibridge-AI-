"""Media storage service supporting AWS S3, Cloudinary, and local disk fallback."""

from __future__ import annotations

import hashlib
import time
import uuid
from pathlib import Path
from typing import Any, Dict, Optional

import httpx

from app.core.config import get_settings


class StorageService:
    def __init__(self) -> None:
        self.settings = get_settings()
        Path(self.settings.local_upload_dir).mkdir(parents=True, exist_ok=True)

    def create_presigned_upload(self, user_id: str, filename: str, content_type: str = "image/jpeg") -> Dict[str, Any]:
        safe_ext = Path(filename).suffix.lower() or ".jpg"
        object_key = f"users/{user_id}/{uuid.uuid4().hex}{safe_ext}"
        provider = self.settings.storage_provider.lower()

        if provider == "s3" and self.settings.aws_s3_bucket:
            import boto3  # type: ignore

            s3 = boto3.client(
                "s3",
                region_name=self.settings.aws_region,
                aws_access_key_id=self.settings.aws_access_key_id or None,
                aws_secret_access_key=self.settings.aws_secret_access_key or None,
            )
            upload_url = s3.generate_presigned_url(
                "put_object",
                Params={
                    "Bucket": self.settings.aws_s3_bucket,
                    "Key": object_key,
                    "ContentType": content_type,
                },
                ExpiresIn=900,
            )
            file_url = f"https://{self.settings.aws_s3_bucket}.s3.{self.settings.aws_region}.amazonaws.com/{object_key}"
            return {
                "provider": "s3",
                "upload_url": upload_url,
                "file_url": file_url,
                "object_key": object_key,
                "method": "PUT",
                "headers": {"Content-Type": content_type},
            }

        if provider == "cloudinary" and self.settings.cloudinary_cloud_name and self.settings.cloudinary_api_secret:
            timestamp = int(time.time())
            public_id = object_key.rsplit(".", 1)[0]
            sig_base = f"public_id={public_id}&timestamp={timestamp}{self.settings.cloudinary_api_secret}"
            signature = hashlib.sha1(sig_base.encode("utf-8")).hexdigest()
            return {
                "provider": "cloudinary",
                "upload_url": f"https://api.cloudinary.com/v1_1/{self.settings.cloudinary_cloud_name}/image/upload",
                "file_url": f"https://res.cloudinary.com/{self.settings.cloudinary_cloud_name}/image/upload/{public_id}{safe_ext}",
                "object_key": public_id,
                "method": "POST",
                "fields": {
                    "api_key": self.settings.cloudinary_api_key,
                    "timestamp": str(timestamp),
                    "public_id": public_id,
                    "signature": signature,
                },
            }

        # Local fallback
        return {
            "provider": "local",
            "upload_url": f"/uploads/local/{object_key}",
            "file_url": f"local://{object_key}",
            "object_key": object_key,
            "method": "PUT",
            "headers": {"Content-Type": content_type},
        }

    def _safe_local_path(self, key: str) -> Path:
        """Resolve a key inside the upload dir; reject absolute paths, drive letters and traversal."""
        root = Path(self.settings.local_upload_dir).resolve()
        target = (root / key.lstrip("/\\")).resolve()
        if root != target and root not in target.parents:
            raise ValueError("Invalid storage key.")
        return target

    def save_local_bytes(self, object_key: str, data: bytes) -> str:
        clean_key = object_key.lstrip("/").replace("..", "")
        target = self._safe_local_path(clean_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return f"local://{clean_key}"

    def delete_object(self, file_url: Optional[str]) -> bool:
        """Delete an uploaded medical image from S3, Cloudinary, or local disk."""
        if not file_url:
            return False

        if file_url.startswith("local://"):
            rel = file_url.removeprefix("local://").lstrip("/").replace("..", "")
            try:
                target = self._safe_local_path(rel)
            except ValueError:
                return False
            if target.exists() and target.is_file():
                target.unlink()
                return True
            return False

        if ".amazonaws.com/" in file_url and self.settings.aws_s3_bucket:
            try:
                import boto3  # type: ignore

                key = file_url.split(".amazonaws.com/", 1)[1]
                s3 = boto3.client(
                    "s3",
                    region_name=self.settings.aws_region,
                    aws_access_key_id=self.settings.aws_access_key_id or None,
                    aws_secret_access_key=self.settings.aws_secret_access_key or None,
                )
                s3.delete_object(Bucket=self.settings.aws_s3_bucket, Key=key)
                return True
            except Exception:
                return False

        if "res.cloudinary.com/" in file_url and self.settings.cloudinary_api_secret:
            try:
                public_id = file_url.split("/image/upload/", 1)[1].rsplit(".", 1)[0]
                timestamp = int(time.time())
                sig_base = f"public_id={public_id}&timestamp={timestamp}{self.settings.cloudinary_api_secret}"
                signature = hashlib.sha1(sig_base.encode("utf-8")).hexdigest()
                resp = httpx.post(
                    f"https://api.cloudinary.com/v1_1/{self.settings.cloudinary_cloud_name}/image/destroy",
                    data={
                        "public_id": public_id,
                        "api_key": self.settings.cloudinary_api_key,
                        "timestamp": str(timestamp),
                        "signature": signature,
                    },
                    timeout=8.0,
                )
                return resp.status_code == 200
            except Exception:
                return False

        return False


storage_service = StorageService()

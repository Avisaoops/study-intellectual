from tempfile import TemporaryDirectory

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase

from apps.flashcards.models import Flashcard
from .models import Course, Document


class LibraryTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user("reader")
        self.space = Course.objects.create(title="Music", owner=self.owner)
        self.client.force_authenticate(self.owner)
        self.url = "/api/documents/"
        self.data = {"course": self.space.pk, "title": "Chords", "notes": "Three notes"}

    def test_file_round_trip(self):
        with TemporaryDirectory() as root, self.settings(MEDIA_ROOT=root):
            response = self.client.post(self.url, {
                **self.data, "attachment": SimpleUploadedFile("song.txt", b"song")
            })
            self.assertEqual(response.status_code, 201)
            self.assertNotIn("attachment", response.data)
            doc = Document.objects.get()
            detail = f"{self.url}{doc.pk}/"
            download = self.client.get(detail + "download/")
            self.assertEqual(b"".join(download.streaming_content), b"song")
            self.assertEqual(self.client.patch(detail, {"progress": 101}).status_code, 400)
            result = self.client.patch(detail, {"bookmarked": True, "progress": 80, "folder": "Jazz"})
            self.assertEqual(result.data["progress"], 80)
            self.assertTrue(result.data["bookmarked"])
            with self.captureOnCommitCallbacks(execute=True):
                self.assertEqual(self.client.delete(detail).status_code, 204)
            self.assertFalse(doc.attachment.storage.exists(doc.attachment.name))

    def test_private(self):
        doc = Document.objects.create(course=self.space, title="Private")
        self.client.force_authenticate(User.objects.create_user("other"))
        self.assertEqual(self.client.get(self.url).data, [])
        self.assertEqual(self.client.post(self.url, self.data).status_code, 400)
        detail = f"{self.url}{doc.pk}/"
        self.assertEqual(self.client.get(detail + "download/").status_code, 404)
        self.assertEqual(self.client.post(detail + "card/", {}).status_code, 404)
        self.assertEqual(self.client.delete(detail).status_code, 404)

    def test_invalid_upload(self):
        for name in ("bad.pdf", "bad.docx", "bad.exe"):
            result = self.client.post(self.url, {
                **self.data, "attachment": SimpleUploadedFile(name, b"wrong")
            })
            self.assertEqual(result.status_code, 400)

    def test_note_to_card(self):
        response = self.client.post(self.url, self.data, format="json")
        url = f"{self.url}{response.data['id']}/card/"
        self.assertEqual(self.client.post(url, {}).status_code, 400)
        self.assertEqual(self.client.post(url, {"front": "Chord?", "back": "Three notes"}).status_code, 201)
        self.assertEqual(Flashcard.objects.get(user=self.owner).concept.topic.course, self.space)

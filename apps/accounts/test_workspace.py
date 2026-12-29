from rest_framework.test import APITestCase
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token


class WorkspaceTests(APITestCase):
    url = "/api/auth/workspace/"
    password = "Maple-pond-729!"

    def setUp(self):
        self.user = User.objects.create_user(username="river", password=self.password)
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION="Token " + self.token.key)

    def test_registration(self):
        self.client.credentials()
        self.assertEqual(self.client.get(self.url).status_code, 401)
        data = dict(username="willow", password1=self.password, password2=self.password)
        response = self.client.post("/api/auth/register/", data, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.client.post("/api/auth/register/", data, format="json").status_code, 400)
        self.client.credentials(HTTP_AUTHORIZATION="Token " + response.data["token"])
        self.assertFalse(self.client.get(self.url).data["onboarded"])

    def test_preferences_and_planner(self):
        values = dict(display_name="آویسا", semester=7, theme="Minimal", goal=75,
                      tasks=[dict(id="t", text="Review", completed=False)],
                      exams=[dict(name="Architecture", date="2030-05-01")], onboarded=True)
        self.assertEqual(self.client.patch(self.url, values, format="json").status_code, 200)
        self.client.patch(self.url, {"dark": True}, format="json")
        result = self.client.get(self.url).data
        for key, value in values.items():
            self.assertEqual(result[key], value)
        other = User.objects.create_user(username="other")
        self.client.force_authenticate(other)
        self.assertEqual(self.client.get(self.url).data["tasks"], [])

    def test_invalid_settings(self):
        for data in [{"goal": 0}, {"theme": "other"}, {"tasks": [{}]}, {"avatar": "invalid"}]:
            self.assertEqual(self.client.patch(self.url, data, format="json").status_code, 400)

    def test_change_password(self):
        data = dict(old_password="incorrect", new_password1="Orchid!9834", new_password2="Orchid!9834")
        self.assertEqual(self.client.post("/api/auth/password/", data).status_code, 400)
        data["old_password"] = self.password
        self.assertEqual(self.client.post("/api/auth/password/", data).status_code, 204)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(data["new_password1"]))
        self.assertEqual(self.client.get(self.url).status_code, 401)

    def test_sign_out(self):
        self.assertEqual(self.client.post("/api/auth/sign-out/").status_code, 204)
        self.assertEqual(self.client.get(self.url).status_code, 401)

    def test_learning_paths_and_legacy_deadlines(self):
        from uuid import uuid4
        old = [{"name": "Architecture", "date": "2030-06-05"}]
        self.client.patch(self.url, {"exams": old}, format="json")
        path = dict(id=str(uuid4()), title="Learn Italian", deadline=None,
                    milestones=[dict(id=str(uuid4()), title="Order coffee", completed=False, date=None)],
                    resources=[dict(id=str(uuid4()), title="Notes", url="https://example.org/italian")],
                    sessions=[dict(id=str(uuid4()), title="Listen", date="2030-06-01", minutes=15, completed=True)])
        data = dict(paths=[path], interests=["Languages"], learning_goal="Learn Italian")
        self.assertEqual(self.client.patch(self.url, data, format="json").status_code, 200)
        saved = self.client.get(self.url).data
        self.assertEqual(saved["paths"], [path])
        self.assertEqual(saved["exams"], old)
        path["resources"][0]["url"] = "ftp://example.org/test"
        self.assertEqual(self.client.patch(self.url, data, format="json").status_code, 400)
        self.client.force_authenticate(User.objects.create_user(username="island"))
        self.assertEqual(self.client.get(self.url).data["paths"], [])

    def test_undated_goal_and_empty_paths(self):
        data = dict(exams=[dict(name="Finish my book", date=None, completed=True)], paths=[])
        response = self.client.patch(self.url, data, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["exams"], data["exams"])

class PlannerTests(APITestCase):
    def setUp(self):
        self.url = "/api/auth/workspace/"
        self.client.force_authenticate(User.objects.create_user("planner"))
        self.task = dict(id="1", text="Learn", completed=False, minutes=30,
                         earliest="2031-02-01", deadline="2031-02-03", priority="High",
                         document=3, path="00000000-0000-4000-8000-000000000001")

    def test_schedule(self):
        data = dict(tasks=[self.task], availability=[0, 60, 90, 30, 45, 0, 0])
        self.assertEqual(self.client.patch(self.url, data, format="json").status_code, 200)
        for key, value in data.items():
            self.assertEqual(self.client.get(self.url).data[key], value)

    def test_invalid_schedule(self):
        for data in (dict(availability=[0]*7), dict(availability=[30]),
                     dict(tasks=[self.task, self.task]),
                     dict(tasks=[dict(self.task, deadline="2030-01-01")])):
            self.assertEqual(self.client.patch(self.url, data, format="json").status_code, 400)

    def test_display_preferences(self):
        prefs = dict(language="fa", calendar="persian", firstDay=5, clock="24",
                     dateStyle="medium", size=115, motion=True, contrast=True,
                     quote="ادامه بده", hidden=["recent"])
        self.assertEqual(self.client.patch(self.url, {"preferences": prefs}, format="json").status_code, 200)
        self.assertEqual(self.client.get(self.url).data["preferences"], prefs)
        prefs["firstDay"] = 9
        self.assertEqual(self.client.patch(self.url, {"preferences": prefs}, format="json").status_code, 400)

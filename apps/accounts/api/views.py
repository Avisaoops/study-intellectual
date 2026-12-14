
from django.contrib.auth import authenticate, login
from django.http import JsonResponse
from django.views.decorators.http import require_GET
from django.views.decorators.csrf import ensure_csrf_cookie, csrf_protect
from django.utils.decorators import method_decorator

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework import status
from rest_framework.views import APIView

from django.contrib.auth import logout
from apps.accounts.forms import SignUpForm

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def current_user(request):
    user = request.user

    return Response({
        'id': user.id,
        'username': user.username,
        'email': user.email,
    })


@method_decorator(csrf_protect, name='dispatch')
class APILoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')

        if not username or not password:
            return Response(
                {'detail': 'Username and password are required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = authenticate(
            request=request,
            username=username,
            password=password
        )

        if user is None:
            return Response(
                {'detail': 'Invalid username or password.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        login(request, user)

        return Response({
            'detail': 'Login successful.',
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
            }
        }, status=status.HTTP_200_OK)

@method_decorator(csrf_protect, name='dispatch')
class APILogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        logout(request)

        return Response(
            {'detail': 'Logout successful.'},
            status=status.HTTP_200_OK
        )
@method_decorator(csrf_protect, name='dispatch')
class APISignupView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        form = SignUpForm(request.data)

        if not form.is_valid():
            return Response(
                {'errors': form.errors},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = form.save()

        return Response(
            {
                'detail': 'Registration successful.',
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email,
                }
            },
            status=status.HTTP_201_CREATED
        )

@require_GET
@ensure_csrf_cookie
def csrf_token(request):
    return JsonResponse({
        'detail': 'CSRF cookie set.'
    })

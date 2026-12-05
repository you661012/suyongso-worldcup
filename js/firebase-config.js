// Firebase 설정값: 이 사이트가 어느 Firebase 프로젝트에 붙을지 알려 준다.
// 비밀번호가 아니라 주소라서 공개돼도 된다. 데이터는 firebase-rules.json의 보안 규칙이 지킨다.
// null로 바꾸면 혼자 모드(같은 브라우저의 탭끼리만 연결)로 돈다.
export const firebaseConfig = {
  apiKey: "AIzaSyCA-sxXi8JjLifP_ewSvoVV1WYRR8APu6U",
  authDomain: "aemineo-gym.firebaseapp.com",
  databaseURL: "https://aemineo-gym-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "aemineo-gym",
  storageBucket: "aemineo-gym.firebasestorage.app",
  messagingSenderId: "719869299384",
  appId: "1:719869299384:web:2098fd2c7d94be1d75c24d",
};

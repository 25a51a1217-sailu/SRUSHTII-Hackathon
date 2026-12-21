import {
  collection,
  addDoc,
  getDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { db } from "./firebase.js";

// Application entry point.
// Import { db } from "./firebase.js" in other modules that need Firestore access.
console.info("App initialized. Firestore instance ready:", Boolean(db));

// TEMPORARY: Firestore write-and-read connection test.
// Remove this function and delete the "connection_test" collection after verifying.
async function testFirestoreConnection() {
  try {
    const docRef = await addDoc(collection(db, "connection_test"), {
      message: "Hello from SRUSHTII-Hackathon",
      createdAt: new Date().toISOString()
    });
    console.log("Firestore write OK. Document ID:", docRef.id);

    const snapshot = await getDoc(docRef);
    if (snapshot.exists()) {
      console.log("Firestore read OK. Data:", snapshot.data());
    } else {
      console.warn("Firestore read returned no document for ID:", docRef.id);
    }
  } catch (error) {
    console.error("Firestore connection test failed:", error);
  }
}

testFirestoreConnection();

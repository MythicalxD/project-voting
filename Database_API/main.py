import os
import dotenv
import mysql.connector
import bcrypt
import jwt
from fastapi import FastAPI, HTTPException, status, Request, Form
from fastapi.middleware.cors import CORSMiddleware
from mysql.connector import errorcode

# Load environment variables
dotenv.load_dotenv()

app = FastAPI()

# CORS setup
origins = [
    "http://localhost:8082",
    "http://127.0.0.1:8082",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MySQL connection
try:
    cnx = mysql.connector.connect(
        user=os.environ["MYSQL_USER"],
        password=os.environ["MYSQL_PASSWORD"],
        host=os.environ["MYSQL_HOST"],
        database=os.environ["MYSQL_DB"],
    )
    cursor = cnx.cursor()
except mysql.connector.Error as err:
    if err.errno == errorcode.ER_ACCESS_DENIED_ERROR:
        print("Something is wrong with your user name or password")
    elif err.errno == errorcode.ER_BAD_DB_ERROR:
        print("Database does not exist")
    else:
        print(err)

# -----------------------------------------------------------------
# Login route (NO token required)
# -----------------------------------------------------------------
@app.post("/login")
async def login(voter_id: str = Form(...), password: str = Form(...)):
    try:
        cursor.execute("SELECT voter_id, role, password FROM voters WHERE voter_id = %s", (voter_id,))
        result = cursor.fetchone()
        if not result:
            raise HTTPException(status_code=401, detail="Invalid voter ID")

        stored_hash = result[2].encode("utf-8")
        if not bcrypt.checkpw(password.encode("utf-8"), stored_hash):
            raise HTTPException(status_code=401, detail="Incorrect password")

        # Generate JWT token
        role = result[1]
        token = jwt.encode(
            {"voter_id": voter_id, "role": role},
            os.environ["SECRET_KEY"],
            algorithm="HS256"
        )

        return {"token": token, "role": role}

    except mysql.connector.Error as err:
        print(err)
        raise HTTPException(status_code=500, detail="Database error")

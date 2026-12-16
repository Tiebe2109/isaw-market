<?php
// 1. Database Connection Settings
$host = "localhost";
$user = "root";
$pass = "";
$dbname = "school";

$conn = mysqli_connect($host, $user, $pass, $dbname);

if (!$conn) {
    die("Error: ዳታቤዙ አልተገናኘም! " . mysqli_connect_error());
}

// 2. Registration Logic (Only runs if button is clicked)
$message = ""; // To store the result message

if (isset($_POST['register'])) {
    $username = $_POST['user_name'];
    $grade = $_POST['grade'];
    $age = $_POST['age'];
    $password = $_POST['password'];

    $sql = "INSERT INTO student (username, grade, age, password) 
            VALUES ('$username', '$grade', '$age', '$password')";

    if (mysqli_query($conn, $sql)) {
        $message = "<div style='color: green;'>Student registered
         successfully!</div>";
    } else {
        $message = "<div style='color: red;'>Error: " . 
        mysqli_error($conn) . "</div>";
    }
}
?>

<!DOCTYPE html>
<html>
<head>
    <title>Student Registration</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
            margin: 0;
            background-color: #f4f4f4;
        }

        form {
            background: white;
            padding: 25px;
            border-radius: 8px;
            box-shadow: 0 4px 10px rgba(0,0,0,0.1);
            width: 320px;
        }

        h2 {
            text-align: center;
            color: #333;
        }

        input {
            width: 100%;
            padding: 12px;
            margin-bottom: 15px;
            border: 1px solid #ccc;
            border-radius: 4px;
            box-sizing: border-box;
        }

        button {
            width: 100%;
            padding: 12px;
            background-color: #28a745;
            color: white;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 16px;
            font-weight: bold;
        }

        button:hover {
            background-color: #218838;
        }

        .msg-container {
            text-align: center;
            margin-bottom: 10px;
        }
    </style>
</head>
<body>

    <form method="POST" action="">
        <h2>Student Register</h2>
        <div class="msg-container">
            <?php echo $message; ?>
        </div>
        <input type="text" name="user_name" placeholder="Username" required>
        <input type="number" name="grade" placeholder="Grade" required>
        <input type="number" name="age" placeholder="Age" required>
        <input type="password" name="password" placeholder="Password" required>
        
        <button type="submit" name="register">Register Student</button>
    </form>

</body>
</html>
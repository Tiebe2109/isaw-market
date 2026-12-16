<?php
$host = "localhost";
$username = "root";
$pass = "";
$dname = "etubsub";
$conn = mysqli_connect($host, $username, $pass, $dname);

if (!$conn) {
    die("Error: Connection failed: " . mysqli_connect_error());
}else 
    { echo "Database is connected successfully";
        }


$message = "";
//sample code for registration 
if(isset($_POST['register'])){
    $username=$_POST['uname'];
    $password=$_POST['pass'];
$sql="INSERT iNTO us (USNAME,PASSWORD) VALUES 
('$username','$password')";

if(mysqli_query($conn, $sql)){
$message = "<div style='color:green;'>success</div>";
}
else{ $message= "<div style='color:red;'>failed: 
    " . mysqli_error($conn) ."</div>";}
}
CREATE TABLE X( 
    ID AUTO INCREAMENT INT (12);
    NAME TEXT (30);
    ADDRESS VARCHAR (30);
    PHONE INT (12);
);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        form{
             color:red;
             
        }
        </style>
</head>
<body>
<form class="form" method="POST" action="">
    <h2>register</h2>
    <div>
        <?php echo $message; ?>
        
</div>
<input type="text" name="uname"><br><br><br>
<input type="password" name="pass"><br><br>
<button type="submit" name="register"> register now</button>
</body>
</html>

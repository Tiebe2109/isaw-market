// 1. Database Connection Settings
$host = "localhost";
$user = "root";
$pass = "";
$dbname = "school";

$conn = mysqli_connect($host, $user, $pass, $dbname);

if (!$conn) {
    die("Error: ዳታቤዙ አልተገናኘም! " . mysqli_connect_error());
}

region = "ap-southeast-2"
vpc_name = "EKS-Demo-VPC"
vpc_cidr = "10.1.0.0/16"

 subnets = [
  {
    name = "subnet-1"
    cidr_block = "10.1.1.0/24"
    availability_zone = "ap-southeast-2a"
  },

  {
    name = "subnet-2",
    cidr_block = "10.1.2.0/24",
    availability_zone = "ap-southeast-2b"
  },
  {
    name = "subnet-3",
    cidr_block = "10.1.3.0/24",
    availability_zone = "ap-southeast-2c"
  }
 ]

cluster_name = "eks-cluster"
node_group_name = "eks-node-group"

instance_types = ["c7i-flex.large"]
capacity_type  = "SPOT"

desired_size = 1
min_size     = 1
max_size     = 1

disk_size = 20

repositories = [
  "frontend",
  "gateway",
  "auth",
  "order-service",
  "orders",
  "product-service",
  "user-service"
]
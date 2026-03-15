const ib = document.getElementById("ib");
const lc = document.getElementById("lc");
const counter = document.getElementById("taskCounter");

function addtask(){

    let task = ib.value.trim();

    if(task === ""){
        alert("Please enter a task!");
        return;
    }

    let li = document.createElement("li");
    li.innerHTML = task;
    lc.appendChild(li);

    // delete button
    let span = document.createElement("span");
    span.innerHTML = "\u00d7";
    li.appendChild(span);

    // edit button
    let edit = document.createElement("button");
    edit.innerHTML = "✏️";
    edit.className = "editBtn";
    li.appendChild(edit);

    ib.value="";
    saveData();
    updateCounter();
}

lc.addEventListener("click", function(e){

    if(e.target.tagName === "LI"){
        e.target.classList.toggle("ck");
        saveData();
        updateCounter();
    }

    else if(e.target.tagName === "SPAN"){
        e.target.parentElement.remove();
        saveData();
        updateCounter();
    }

    else if(e.target.classList.contains("editBtn")){
        let newTask = prompt("Edit task:", e.target.parentElement.firstChild.textContent);
        if(newTask){
            e.target.parentElement.firstChild.textContent = newTask;
            saveData();
        }
    }

}, false);


// CLEAR ALL
function clearAll(){
    lc.innerHTML="";
    localStorage.removeItem("data");
    updateCounter();
}


// SAVE
function saveData(){
    localStorage.setItem("data", lc.innerHTML);
}


// LOAD
function showTask(){
    lc.innerHTML = localStorage.getItem("data") || "";
    updateCounter();
}

showTask();


// TASK COUNTER
function updateCounter(){
    let tasks = lc.getElementsByTagName("li");
    let remaining = 0;

    for(let i=0;i<tasks.length;i++){
        if(!tasks[i].classList.contains("ck")){
            remaining++;
        }
    }

    counter.innerText = remaining + " tasks remaining";
}


// FILTER TASKS
function filterTasks(type){

    let tasks = lc.getElementsByTagName("li");

    for(let task of tasks){

        if(type === "all"){
            task.style.display = "block";
        }

        else if(type === "completed"){
            task.style.display = task.classList.contains("ck") ? "block" : "none";
        }

        else if(type === "pending"){
            task.style.display = !task.classList.contains("ck") ? "block" : "none";
        }
    }
}
showTask();